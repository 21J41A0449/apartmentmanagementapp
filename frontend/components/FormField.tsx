import { ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

interface BaseFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  className?: string;
  children?: ReactNode;
}

interface InputFieldProps extends BaseFieldProps {
  type?: 'text' | 'email' | 'tel' | 'number' | 'date' | 'time' | 'password';
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
}

interface TextareaFieldProps extends BaseFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}

interface SelectFieldProps extends BaseFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  options: { value: string; label: string }[];
}

interface CheckboxFieldProps extends BaseFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function FieldWrapper({ label, error, required, className, children }: BaseFieldProps) {
  return (
    <div className={cn('space-y-2', className)}>
      <Label className={cn('text-sm font-medium', error && 'text-red-600')}>
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </Label>
      {children}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function InputField({ 
  label, 
  error, 
  required, 
  className, 
  type = 'text', 
  value, 
  onChange, 
  placeholder,
  min,
  max,
  step
}: InputFieldProps) {
  return (
    <FieldWrapper label={label} error={error} required={required} className={className}>
      <Input
        type={type}
        value={value}
        onChange={(e) => {
          const newValue = type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
          onChange(newValue);
        }}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        className={cn(error && 'border-red-500 focus:border-red-500')}
        aria-invalid={!!error}
        aria-describedby={error ? `${label}-error` : undefined}
      />
    </FieldWrapper>
  );
}

export function TextareaField({ 
  label, 
  error, 
  required, 
  className, 
  value, 
  onChange, 
  placeholder,
  rows = 3
}: TextareaFieldProps) {
  return (
    <FieldWrapper label={label} error={error} required={required} className={className}>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={cn(error && 'border-red-500 focus:border-red-500')}
        aria-invalid={!!error}
        aria-describedby={error ? `${label}-error` : undefined}
      />
    </FieldWrapper>
  );
}

export function SelectField({ 
  label, 
  error, 
  required, 
  className, 
  value, 
  onChange, 
  placeholder,
  options
}: SelectFieldProps) {
  return (
    <FieldWrapper label={label} error={error} required={required} className={className}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className={cn(error && 'border-red-500 focus:border-red-500')}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldWrapper>
  );
}

export function CheckboxField({ 
  label, 
  error, 
  required, 
  className, 
  checked, 
  onChange 
}: CheckboxFieldProps) {
  return (
    <FieldWrapper label={label} error={error} required={required} className={className}>
      <div className="flex items-center space-x-2">
        <Checkbox
          checked={checked}
          onCheckedChange={onChange}
          aria-invalid={!!error}
          aria-describedby={error ? `${label}-error` : undefined}
        />
        <Label className="text-sm font-normal cursor-pointer">
          {label}
        </Label>
      </div>
    </FieldWrapper>
  );
}
