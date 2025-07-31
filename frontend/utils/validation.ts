export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  min?: number;
  max?: number;
  custom?: (value: any) => string | null;
}

export interface ValidationRules {
  [key: string]: ValidationRule;
}

export interface ValidationErrors {
  [key: string]: string;
}

export function validateField(value: any, rules: ValidationRule): string | null {
  if (rules.required && (!value || (typeof value === 'string' && value.trim() === ''))) {
    return 'This field is required';
  }

  if (!value && !rules.required) {
    return null; // Optional field with no value is valid
  }

  if (typeof value === 'string') {
    if (rules.minLength && value.length < rules.minLength) {
      return `Must be at least ${rules.minLength} characters long`;
    }

    if (rules.maxLength && value.length > rules.maxLength) {
      return `Must be no more than ${rules.maxLength} characters long`;
    }

    if (rules.pattern && !rules.pattern.test(value)) {
      return 'Invalid format';
    }
  }

  if (typeof value === 'number') {
    if (rules.min !== undefined && value < rules.min) {
      return `Must be at least ${rules.min}`;
    }

    if (rules.max !== undefined && value > rules.max) {
      return `Must be no more than ${rules.max}`;
    }
  }

  if (rules.custom) {
    return rules.custom(value);
  }

  return null;
}

export function validateForm(data: any, rules: ValidationRules): ValidationErrors {
  const errors: ValidationErrors = {};

  for (const [field, fieldRules] of Object.entries(rules)) {
    const error = validateField(data[field], fieldRules);
    if (error) {
      errors[field] = error;
    }
  }

  return errors;
}

// Common validation patterns
export const patterns = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  phone: /^[\+]?[1-9][\d]{0,15}$/,
  time: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/,
  alphanumeric: /^[a-zA-Z0-9]+$/,
  numeric: /^\d+$/,
};

// Common validation rules
export const commonRules = {
  required: { required: true },
  email: { 
    required: true, 
    pattern: patterns.email,
    custom: (value: string) => {
      if (value && !patterns.email.test(value)) {
        return 'Please enter a valid email address';
      }
      return null;
    }
  },
  phone: { 
    pattern: patterns.phone,
    custom: (value: string) => {
      if (value && !patterns.phone.test(value)) {
        return 'Please enter a valid phone number';
      }
      return null;
    }
  },
  name: { 
    required: true, 
    minLength: 2, 
    maxLength: 50,
    custom: (value: string) => {
      if (value && value.trim().length < 2) {
        return 'Name must be at least 2 characters long';
      }
      return null;
    }
  },
  title: { 
    required: true, 
    minLength: 3, 
    maxLength: 100 
  },
  description: { 
    required: true, 
    minLength: 10, 
    maxLength: 1000 
  },
  amount: { 
    required: true, 
    min: 0.01,
    custom: (value: number) => {
      if (value <= 0) {
        return 'Amount must be greater than 0';
      }
      return null;
    }
  },
  positiveInteger: { 
    required: true, 
    min: 1,
    custom: (value: number) => {
      if (!Number.isInteger(value) || value < 1) {
        return 'Must be a positive whole number';
      }
      return null;
    }
  },
  time: {
    pattern: patterns.time,
    custom: (value: string) => {
      if (value && !patterns.time.test(value)) {
        return 'Please enter a valid time (HH:MM)';
      }
      return null;
    }
  },
  futureDate: {
    required: true,
    custom: (value: Date | string) => {
      const date = new Date(value);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (date < today) {
        return 'Date must be today or in the future';
      }
      return null;
    }
  }
};

export function getErrorMessage(error: any): string {
  if (typeof error === 'string') {
    return error;
  }

  if (error?.message) {
    // Handle API errors with specific messages
    if (error.message.includes('already exists')) {
      return 'This item already exists. Please check your input and try again.';
    }
    
    if (error.message.includes('not found')) {
      return 'The requested item could not be found. It may have been deleted or moved.';
    }
    
    if (error.message.includes('permission denied') || error.message.includes('access denied')) {
      return 'You do not have permission to perform this action.';
    }
    
    if (error.message.includes('invalid argument') || error.message.includes('validation')) {
      return 'Please check your input and try again.';
    }
    
    if (error.message.includes('network') || error.message.includes('fetch')) {
      return 'Network error. Please check your connection and try again.';
    }
    
    return error.message;
  }

  if (error?.code) {
    switch (error.code) {
      case 'NETWORK_ERROR':
        return 'Network error. Please check your connection and try again.';
      case 'TIMEOUT':
        return 'Request timed out. Please try again.';
      case 'UNAUTHORIZED':
        return 'You are not authorized to perform this action.';
      case 'FORBIDDEN':
        return 'You do not have permission to perform this action.';
      case 'NOT_FOUND':
        return 'The requested resource could not be found.';
      case 'CONFLICT':
        return 'This action conflicts with existing data.';
      case 'VALIDATION_ERROR':
        return 'Please check your input and try again.';
      default:
        return 'An unexpected error occurred. Please try again.';
    }
  }

  return 'An unexpected error occurred. Please try again.';
}
