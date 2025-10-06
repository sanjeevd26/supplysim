import sgMail from '@sendgrid/mail';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=sendgrid',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key || !connectionSettings.settings.from_email)) {
    throw new Error('SendGrid not connected');
  }
  return {apiKey: connectionSettings.settings.api_key, email: connectionSettings.settings.from_email};
}

async function getUncachableSendGridClient() {
  const {apiKey, email} = await getCredentials();
  sgMail.setApiKey(apiKey);
  return {
    client: sgMail,
    fromEmail: email
  };
}

export interface EmailRecipient {
  email: string;
  name?: string;
}

export interface GameSetupEmailData {
  gameName: string;
  teamName: string;
  username: string;
  password: string;
  gameUrl: string;
}

export interface GameActivatedEmailData {
  gameName: string;
  teamName: string;
  gameUrl: string;
  totalRounds: number;
}

export interface RoundPhaseEmailData {
  gameName: string;
  teamName: string;
  round: number;
  phase: 'briefing' | 'decision' | 'locked' | 'results';
  gameUrl: string;
  decisionDeadline?: Date;
}

export class EmailService {
  
  async sendGameSetupEmail(to: EmailRecipient, data: GameSetupEmailData): Promise<void> {
    try {
      const {client, fromEmail} = await getUncachableSendGridClient();
      
      const msg = {
        to: to.email,
        from: fromEmail,
        subject: `Welcome to ${data.gameName} - SupplySim AI`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Welcome to SupplySim AI!</h2>
            <p>You've been added to <strong>${data.gameName}</strong> as part of <strong>${data.teamName}</strong>.</p>
            
            <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3>Your Login Credentials</h3>
              <p><strong>Username:</strong> ${data.username}</p>
              <p><strong>Password:</strong> ${data.password}</p>
            </div>
            
            <p><a href="${data.gameUrl}" style="background-color: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Access Game</a></p>
            
            <p style="color: #666; font-size: 14px; margin-top: 30px;">Please keep your credentials secure and change your password after your first login.</p>
          </div>
        `,
      };
      
      await client.send(msg);
      console.log(`[Email] Game setup email sent to ${to.email}`);
    } catch (error) {
      console.error('[Email] Failed to send game setup email:', error);
      throw error;
    }
  }

  async sendGameActivatedEmail(to: EmailRecipient, data: GameActivatedEmailData): Promise<void> {
    try {
      const {client, fromEmail} = await getUncachableSendGridClient();
      
      const msg = {
        to: to.email,
        from: fromEmail,
        subject: `${data.gameName} is Now Active - SupplySim AI`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Game Ready to Begin!</h2>
            <p><strong>${data.gameName}</strong> has been activated and is now ready to start.</p>
            
            <div style="background-color: #e7f3ff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #0070f3;">
              <p><strong>Team:</strong> ${data.teamName}</p>
              <p><strong>Total Rounds:</strong> ${data.totalRounds}</p>
              <p>The admin will start Round 1 shortly. Stay tuned for the briefing notification.</p>
            </div>
            
            <p><a href="${data.gameUrl}" style="background-color: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View Game</a></p>
            
            <p style="color: #666; font-size: 14px; margin-top: 30px;">Get ready to compete in the supply chain simulation!</p>
          </div>
        `,
      };
      
      await client.send(msg);
      console.log(`[Email] Game activated email sent to ${to.email}`);
    } catch (error) {
      console.error('[Email] Failed to send game activated email:', error);
      throw error;
    }
  }

  async sendRoundBriefingEmail(to: EmailRecipient, data: RoundPhaseEmailData): Promise<void> {
    try {
      const {client, fromEmail} = await getUncachableSendGridClient();
      
      const msg = {
        to: to.email,
        from: fromEmail,
        subject: `Round ${data.round} Briefing - ${data.gameName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Round ${data.round} Briefing Available</h2>
            <p>The briefing for Round ${data.round} of <strong>${data.gameName}</strong> is now available.</p>
            
            <p>Review the market conditions, demand forecasts, and operational metrics to prepare your strategy.</p>
            
            <p><a href="${data.gameUrl}" style="background-color: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View Briefing</a></p>
            
            <p style="color: #666; font-size: 14px; margin-top: 30px;">Team: ${data.teamName}</p>
          </div>
        `,
      };
      
      await client.send(msg);
      console.log(`[Email] Round briefing email sent to ${to.email}`);
    } catch (error) {
      console.error('[Email] Failed to send briefing email:', error);
      throw error;
    }
  }

  async sendDecisionPhaseEmail(to: EmailRecipient, data: RoundPhaseEmailData): Promise<void> {
    try {
      const {client, fromEmail} = await getUncachableSendGridClient();
      
      const deadlineText = data.decisionDeadline 
        ? `<p style="background-color: #fff3cd; padding: 15px; border-radius: 6px; border-left: 4px solid #ffc107;">
             <strong>Decision Deadline:</strong> ${data.decisionDeadline.toLocaleString()}
           </p>`
        : '';
      
      const msg = {
        to: to.email,
        from: fromEmail,
        subject: `Round ${data.round} Decision Phase Started - ${data.gameName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Round ${data.round} - Make Your Decisions</h2>
            <p>The decision phase for Round ${data.round} of <strong>${data.gameName}</strong> has started.</p>
            
            ${deadlineText}
            
            <p>Submit your decisions for:</p>
            <ul>
              <li>Demand Forecasting</li>
              <li>Pricing & Marketing</li>
              <li>Distribution Planning</li>
              <li>Trucking Capacity</li>
              <li>Production Planning</li>
            </ul>
            
            <p><a href="${data.gameUrl}/decision" style="background-color: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Go to Decision Center</a></p>
            
            <p style="color: #666; font-size: 14px; margin-top: 30px;">Team: ${data.teamName}</p>
          </div>
        `,
      };
      
      await client.send(msg);
      console.log(`[Email] Decision phase email sent to ${to.email}`);
    } catch (error) {
      console.error('[Email] Failed to send decision phase email:', error);
      throw error;
    }
  }

  async sendDecisionReminderEmail(to: EmailRecipient, data: RoundPhaseEmailData): Promise<void> {
    try {
      const {client, fromEmail} = await getUncachableSendGridClient();
      
      const msg = {
        to: to.email,
        from: fromEmail,
        subject: `⏰ Deadline Approaching - Round ${data.round} of ${data.gameName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #d32f2f;">⏰ Deadline Approaching</h2>
            <p>The decision deadline for Round ${data.round} of <strong>${data.gameName}</strong> is approaching soon.</p>
            
            ${data.decisionDeadline ? `
              <p style="background-color: #ffebee; padding: 15px; border-radius: 6px; border-left: 4px solid #d32f2f;">
                <strong>Deadline:</strong> ${data.decisionDeadline.toLocaleString()}
              </p>
            ` : ''}
            
            <p>Make sure to submit all your decisions before the deadline to avoid penalties.</p>
            
            <p><a href="${data.gameUrl}/decision" style="background-color: #d32f2f; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Submit Decisions Now</a></p>
            
            <p style="color: #666; font-size: 14px; margin-top: 30px;">Team: ${data.teamName}</p>
          </div>
        `,
      };
      
      await client.send(msg);
      console.log(`[Email] Decision reminder email sent to ${to.email}`);
    } catch (error) {
      console.error('[Email] Failed to send reminder email:', error);
      throw error;
    }
  }

  async sendRoundLockedEmail(to: EmailRecipient, data: RoundPhaseEmailData): Promise<void> {
    try {
      const {client, fromEmail} = await getUncachableSendGridClient();
      
      const msg = {
        to: to.email,
        from: fromEmail,
        subject: `Round ${data.round} Locked - ${data.gameName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Round ${data.round} Locked</h2>
            <p>Round ${data.round} of <strong>${data.gameName}</strong> has been locked for processing.</p>
            
            <p>Your decisions have been submitted and the simulation is being processed. Results will be published soon.</p>
            
            <p style="color: #666; font-size: 14px; margin-top: 30px;">Team: ${data.teamName}</p>
          </div>
        `,
      };
      
      await client.send(msg);
      console.log(`[Email] Round locked email sent to ${to.email}`);
    } catch (error) {
      console.error('[Email] Failed to send locked email:', error);
      throw error;
    }
  }

  async sendResultsPublishedEmail(to: EmailRecipient, data: RoundPhaseEmailData): Promise<void> {
    try {
      const {client, fromEmail} = await getUncachableSendGridClient();
      
      const msg = {
        to: to.email,
        from: fromEmail,
        subject: `Round ${data.round} Results Available - ${data.gameName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Round ${data.round} Results Published</h2>
            <p>The results for Round ${data.round} of <strong>${data.gameName}</strong> are now available.</p>
            
            <p>Review your team's performance metrics:</p>
            <ul>
              <li>Revenue and Profitability</li>
              <li>Service Level Achievement</li>
              <li>Cost Management</li>
              <li>Forecast Accuracy</li>
            </ul>
            
            <p><a href="${data.gameUrl}/analytics" style="background-color: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View Results</a></p>
            
            <p style="color: #666; font-size: 14px; margin-top: 30px;">Team: ${data.teamName}</p>
          </div>
        `,
      };
      
      await client.send(msg);
      console.log(`[Email] Results published email sent to ${to.email}`);
    } catch (error) {
      console.error('[Email] Failed to send results email:', error);
      throw error;
    }
  }

  async sendBulkEmails(recipients: EmailRecipient[], emailType: 'setup' | 'briefing' | 'decision' | 'reminder' | 'locked' | 'results', data: GameSetupEmailData | RoundPhaseEmailData): Promise<void> {
    const promises = recipients.map(async (recipient) => {
      try {
        switch (emailType) {
          case 'setup':
            await this.sendGameSetupEmail(recipient, data as GameSetupEmailData);
            break;
          case 'briefing':
            await this.sendRoundBriefingEmail(recipient, data as RoundPhaseEmailData);
            break;
          case 'decision':
            await this.sendDecisionPhaseEmail(recipient, data as RoundPhaseEmailData);
            break;
          case 'reminder':
            await this.sendDecisionReminderEmail(recipient, data as RoundPhaseEmailData);
            break;
          case 'locked':
            await this.sendRoundLockedEmail(recipient, data as RoundPhaseEmailData);
            break;
          case 'results':
            await this.sendResultsPublishedEmail(recipient, data as RoundPhaseEmailData);
            break;
        }
      } catch (error) {
        console.error(`[Email] Failed to send ${emailType} email to ${recipient.email}:`, error);
      }
    });

    await Promise.allSettled(promises);
  }
}

export const emailService = new EmailService();
