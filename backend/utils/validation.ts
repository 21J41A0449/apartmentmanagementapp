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
  if (rules.required && (value === undefined || value === null || (typeof value === 'string' && value.trim() === ''))) {
    return 'This field is required';
  }

  if ((value === undefined || value === null || value === '') && !rules.required) {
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
    if (isNaN(value)) {
      return 'Must be a valid number';
    }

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
  alphanumeric: /^[a-zA-Z0-9\s]+$/,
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
    maxLength: 100,
    pattern: patterns.alphanumeric
  },
  title: { 
    required: true, 
    minLength: 3, 
    maxLength: 200 
  },
  description: { 
    required: true, 
    minLength: 10, 
    maxLength: 2000 
  },
  amount: { 
    required: true, 
    min: 0.01,
    custom: (value: number) => {
      if (typeof value !== 'number' || value <= 0) {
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
      
      if (isNaN(date.getTime())) {
        return 'Please enter a valid date';
      }
      
      if (date < today) {
        return 'Date must be today or in the future';
      }
      return null;
    }
  }
};

export function createValidationError(message: string, field?: string): Error {
  const error = new Error(message);
  error.name = 'ValidationError';
  if (field) {
    (error as any).field = field;
  }
  return error;
}
