import { Response } from "express";
import { z } from "zod";

/**
 * Utility function to handle errors consistently across API routes
 */
export function handleApiError(error: unknown, res: Response): void {
  if (error instanceof z.ZodError) {
    res.status(400).json({ 
      message: 'Validation error', 
      errors: error.errors 
    });
    return;
  }

  if (error instanceof Error) {
    res.status(400).json({ message: error.message });
    return;
  }

  res.status(500).json({ message: 'An unexpected error occurred' });
}
