import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express, Request, Response, NextFunction } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser } from "@shared/schema";

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

// Extend session to support team authentication
declare module 'express-session' {
  interface SessionData {
    teamId?: string;
    gameId?: string;
    teamAuth?: boolean;
  }
}

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET!,
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    },
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user || !(await comparePasswords(password, user.password))) {
          return done(null, false, { message: "Invalid username or password" });
        }
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.serializeUser((user, done) => done(null, user.id));
  
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  // Login endpoint
  app.post("/api/login", (req, res, next) => {
    passport.authenticate("local", (err: unknown, user: SelectUser | false, info: { message?: string }) => {
      if (err) return next(err);
      if (!user) {
        return res.status(401).json({ error: info?.message || "Invalid credentials" });
      }
      req.login(user, (err) => {
        if (err) return next(err);
        // Don't send password back to client
        const { password, ...userWithoutPassword } = user;
        res.status(200).json(userWithoutPassword);
      });
    })(req, res, next);
  });

  // Logout endpoint
  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  // Get current user
  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    // Don't send password to client
    const { password, ...userWithoutPassword } = req.user!;
    res.json(userWithoutPassword);
  });

  // Get current session (user or team)
  app.get("/api/session", async (req, res) => {
    // Check for user authentication first
    if (req.isAuthenticated() && req.user) {
      const { password, ...userWithoutPassword } = req.user;
      return res.json({
        type: 'user',
        user: userWithoutPassword
      });
    }

    // Check for team authentication
    if (req.session.teamAuth && req.session.teamId && req.session.gameId) {
      try {
        const team = await storage.getTeam(req.session.teamId);
        if (team && team.gameId === req.session.gameId) {
          const { password, ...teamWithoutPassword } = team;
          return res.json({
            type: 'team',
            team: teamWithoutPassword,
            gameId: req.session.gameId
          });
        }
      } catch (error) {
        // Team not found, clear invalid session
        delete req.session.teamId;
        delete req.session.gameId;
        delete req.session.teamAuth;
      }
    }

    // No valid session
    return res.sendStatus(401);
  });

  // Public registration endpoint
  app.post("/api/register", async (req, res) => {
    try {
      const { username, email, password } = req.body;

      // Basic validation
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }

      // Check if username already exists
      const existingUsername = await storage.getUserByUsername(username);
      if (existingUsername) {
        return res.status(400).json({ error: "Username already exists" });
      }

      // Check email if provided
      if (email) {
        const existingEmail = await storage.getUserByEmail(email);
        if (existingEmail) {
          return res.status(400).json({ error: "Email already exists" });
        }
      }

      // Hash password and create user
      const hashedPassword = await hashPassword(password);
      const user = await storage.createUser({
        username,
        email: email || undefined,
        password: hashedPassword,
        role: 'player', // New registrations are always players
      });

      // Auto-login the new user
      req.login(user, (err) => {
        if (err) {
          return res.status(500).json({ error: "Registration successful but login failed" });
        }
        // Don't send password to client
        const { password, ...userWithoutPassword } = user;
        res.status(201).json(userWithoutPassword);
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: errorMessage || "Registration failed" });
    }
  });

  // Team login endpoint - allows multiple concurrent sessions
  app.post("/api/team-login", async (req, res) => {
    try {
      const { gameId, teamName, password } = req.body;

      if (!gameId || !teamName || !password) {
        return res.status(400).json({ error: "Game ID, team name, and password are required" });
      }

      // Find team by game and team name
      const teams = await storage.getTeamsByGame(gameId);
      const team = teams.find(t => t.teamName === teamName && !t.isAI);

      if (!team) {
        return res.status(401).json({ error: "Invalid team credentials" });
      }

      if (!team.password) {
        return res.status(401).json({ error: "This team does not have password access enabled" });
      }

      // Verify password
      const isValid = await comparePasswords(password, team.password);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid team credentials" });
      }

      // Regenerate session to prevent session fixation attacks
      req.session.regenerate((err) => {
        if (err) {
          return res.status(500).json({ error: "Session regeneration failed" });
        }

        // Store team session (not using passport for team logins to allow concurrent sessions)
        req.session.teamId = team.id;
        req.session.gameId = gameId;
        req.session.teamAuth = true;

        // Return team info without password
        const { password: _, ...teamWithoutPassword } = team;
        res.json({ team: teamWithoutPassword });
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: errorMessage || "Team login failed" });
    }
  });

  // Team logout endpoint - clears team session data
  app.post("/api/team-logout", (req, res) => {
    // Regenerate session to prevent session reuse
    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  // Change user password
  app.post("/api/change-password", requireAuth, async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: "Current and new passwords are required" });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ error: "New password must be at least 6 characters" });
      }

      const user = await storage.getUser(req.user!.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Verify current password
      const isValid = await comparePasswords(currentPassword, user.password);
      if (!isValid) {
        return res.status(401).json({ error: "Current password is incorrect" });
      }

      // Hash new password and update
      const hashedPassword = await hashPassword(newPassword);
      await storage.updateUser(user.id, { password: hashedPassword });

      res.json({ message: "Password changed successfully" });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: errorMessage || "Password change failed" });
    }
  });

  // Change team password
  app.post("/api/change-team-password", async (req, res) => {
    try {
      const { teamId, currentPassword, newPassword } = req.body;

      if (!teamId || !currentPassword || !newPassword) {
        return res.status(400).json({ error: "Team ID, current password, and new password are required" });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ error: "New password must be at least 6 characters" });
      }

      const team = await storage.getTeam(teamId);
      if (!team) {
        return res.status(404).json({ error: "Team not found" });
      }

      if (!team.password) {
        return res.status(400).json({ error: "This team does not have password access enabled" });
      }

      // Verify current password
      const isValid = await comparePasswords(currentPassword, team.password);
      if (!isValid) {
        return res.status(401).json({ error: "Current password is incorrect" });
      }

      // Hash new password and update
      const hashedPassword = await hashPassword(newPassword);
      await storage.updateTeam(teamId, { password: hashedPassword });

      res.json({ message: "Team password changed successfully" });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: errorMessage || "Team password change failed" });
    }
  });
}

// Middleware to require authentication (user or team)
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated() && !req.session.teamAuth) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

// Middleware to require admin role
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: "Authentication required" });
  }
  if (req.user!.role !== 'admin') {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}
