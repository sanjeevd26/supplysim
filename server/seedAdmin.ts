import { storage } from "./storage";
import { hashPassword } from "./auth";

export async function seedAdminUser() {
  const adminEmail = "d.sanjeev@gmail.com";
  
  // Check if admin already exists
  const existingAdmin = await storage.getUserByEmail(adminEmail);
  
  if (existingAdmin) {
    console.log("Admin user already exists");
    return;
  }

  // Create admin user
  const hashedPassword = await hashPassword("admin123");
  await storage.createUser({
    username: "admin",
    email: adminEmail,
    password: hashedPassword,
    role: "admin",
  });
  
  console.log("Admin user created successfully");
  if (process.env.NODE_ENV === 'development') {
    console.log("Email: d.sanjeev@gmail.com");
    console.log("Username: admin");
    console.log("Password: admin123");
    console.log("⚠️  Please change the password after first login");
  }
}
