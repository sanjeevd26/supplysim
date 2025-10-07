/**
 * Frontend validation utilities for team decisions
 * Ensures data integrity before submission to backend
 */

export const ValidationRules = {
  /**
   * Check if value is a valid integer (no decimals)
   */
  isInteger: (value: any): boolean => {
    if (value === null || value === undefined || value === '') return false;
    return Number.isInteger(Number(value));
  },

  /**
   * Check if value is a valid price (max 2 decimal places)
   */
  isValidPrice: (value: any): boolean => {
    if (value === null || value === undefined || value === '') return false;
    const num = Number(value);
    if (isNaN(num) || num <= 0) return false;
    // Check if has max 2 decimal places
    return Number(num.toFixed(2)) === num;
  },

  /**
   * Check if value is non-negative
   */
  isNonNegative: (value: any): boolean => {
    if (value === null || value === undefined || value === '') return false;
    const num = Number(value);
    return !isNaN(num) && num >= 0;
  },

  /**
   * Check if value is within range
   */
  isInRange: (value: any, min: number, max: number): boolean => {
    if (value === null || value === undefined || value === '') return false;
    const num = Number(value);
    return !isNaN(num) && num >= min && num <= max;
  },

  /**
   * Check if TDP value is valid (1, 2, or 3)
   */
  isValidTDP: (value: any): boolean => {
    if (value === null || value === undefined || value === '') return false;
    const num = Number(value);
    return [1, 2, 3].includes(num);
  },

  /**
   * Check if value is not null or empty
   */
  isNotEmpty: (value: any): boolean => {
    return value !== null && value !== undefined && value !== '';
  },

  /**
   * Validate forecast value
   */
  validateForecast: (value: any): { valid: boolean; error?: string } => {
    if (!ValidationRules.isNotEmpty(value)) {
      return { valid: false, error: "Forecast is required" };
    }
    if (!ValidationRules.isInteger(value)) {
      return { valid: false, error: "Forecast must be a whole number" };
    }
    if (!ValidationRules.isNonNegative(value)) {
      return { valid: false, error: "Forecast cannot be negative" };
    }
    if (!ValidationRules.isInRange(value, 0, 1000000)) {
      return { valid: false, error: "Forecast exceeds maximum limit (1,000,000)" };
    }
    return { valid: true };
  },

  /**
   * Validate price value
   */
  validatePrice: (value: any): { valid: boolean; error?: string } => {
    if (!ValidationRules.isNotEmpty(value)) {
      return { valid: false, error: "Price is required" };
    }
    if (!ValidationRules.isValidPrice(value)) {
      return { valid: false, error: "Price must be positive with max 2 decimal places" };
    }
    if (!ValidationRules.isInRange(value, 0.01, 10000)) {
      return { valid: false, error: "Price must be between 0.01 and 10,000" };
    }
    return { valid: true };
  },

  /**
   * Validate promotion budget
   */
  validatePromotionBudget: (value: any): { valid: boolean; error?: string } => {
    if (!ValidationRules.isNotEmpty(value)) {
      return { valid: false, error: "Promotion budget is required" };
    }
    if (!ValidationRules.isInteger(value)) {
      return { valid: false, error: "Promotion budget must be a whole number" };
    }
    if (!ValidationRules.isNonNegative(value)) {
      return { valid: false, error: "Promotion budget cannot be negative" };
    }
    if (!ValidationRules.isInRange(value, 0, 10000000)) {
      return { valid: false, error: "Promotion budget exceeds maximum limit (10,000,000)" };
    }
    return { valid: true };
  },

  /**
   * Validate quantity
   */
  validateQuantity: (value: any): { valid: boolean; error?: string } => {
    if (!ValidationRules.isNotEmpty(value)) {
      return { valid: false, error: "Quantity is required" };
    }
    if (!ValidationRules.isInteger(value)) {
      return { valid: false, error: "Quantity must be a whole number" };
    }
    if (!ValidationRules.isNonNegative(value)) {
      return { valid: false, error: "Quantity cannot be negative" };
    }
    if (!ValidationRules.isInRange(value, 0, 1000000)) {
      return { valid: false, error: "Quantity exceeds maximum limit (1,000,000)" };
    }
    return { valid: true };
  },

  /**
   * Validate priority
   */
  validatePriority: (value: any): { valid: boolean; error?: string } => {
    if (!ValidationRules.isNotEmpty(value)) {
      return { valid: false, error: "Priority is required" };
    }
    if (!ValidationRules.isInteger(value)) {
      return { valid: false, error: "Priority must be a whole number" };
    }
    if (!ValidationRules.isInRange(value, 1, 100)) {
      return { valid: false, error: "Priority must be between 1 and 100" };
    }
    return { valid: true };
  },

  /**
   * Validate TDP
   */
  validateTDP: (value: any): { valid: boolean; error?: string } => {
    if (!ValidationRules.isNotEmpty(value)) {
      return { valid: false, error: "TDP is required" };
    }
    if (!ValidationRules.isValidTDP(value)) {
      return { valid: false, error: "TDP must be 1, 2, or 3" };
    }
    return { valid: true };
  },

  /**
   * Validate truck count
   */
  validateTruckCount: (value: any): { valid: boolean; error?: string } => {
    if (!ValidationRules.isNotEmpty(value)) {
      return { valid: false, error: "Number of trucks is required" };
    }
    if (!ValidationRules.isInteger(value)) {
      return { valid: false, error: "Number of trucks must be a whole number" };
    }
    if (!ValidationRules.isNonNegative(value)) {
      return { valid: false, error: "Number of trucks cannot be negative" };
    }
    if (!ValidationRules.isInRange(value, 0, 100)) {
      return { valid: false, error: "Number of trucks exceeds maximum limit (100)" };
    }
    return { valid: true };
  },

  /**
   * Format number for input (removes non-numeric characters except decimal point)
   */
  formatNumberInput: (value: string, allowDecimal: boolean = false): string => {
    if (allowDecimal) {
      // Remove non-numeric characters except decimal point
      let formatted = value.replace(/[^0-9.]/g, '');
      // Ensure only one decimal point
      const parts = formatted.split('.');
      if (parts.length > 2) {
        formatted = parts[0] + '.' + parts.slice(1).join('');
      }
      // Limit to 2 decimal places
      if (parts.length === 2 && parts[1].length > 2) {
        formatted = parts[0] + '.' + parts[1].slice(0, 2);
      }
      return formatted;
    } else {
      // Remove all non-numeric characters
      return value.replace(/[^0-9]/g, '');
    }
  },

  /**
   * Parse input value to number, handling empty strings
   */
  parseInputValue: (value: string): number => {
    if (value === '' || value === null || value === undefined) return 0;
    const num = Number(value);
    return isNaN(num) ? 0 : num;
  },
};

/**
 * Export formatNumberInput as a standalone function for easier imports
 */
export const formatNumberInput = ValidationRules.formatNumberInput;

/**
 * Display formatted number with appropriate separators
 */
export const formatDisplayNumber = (value: number | string | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '0';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '0';
  
  // Check if it has decimals
  if (num % 1 !== 0) {
    return num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  return num.toLocaleString('en-US');
};

/**
 * Format currency for display
 */
export const formatCurrency = (value: number | string | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '$0.00';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};