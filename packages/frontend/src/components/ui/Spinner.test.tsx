import { render, screen } from '@testing-library/react';
import { Spinner } from './Spinner';

describe('Spinner Component', () => {
  test('renders spinner with default size (md)', () => {
    render(<Spinner />);

    const spinner = screen.getByRole('status', { name: /loading/i });
    expect(spinner).toBeInTheDocument();
    expect(spinner).toHaveClass('w-6', 'h-6');
    expect(spinner).toHaveClass('animate-spin');
    expect(spinner).toHaveClass('border-current');
    expect(spinner).toHaveClass('border-t-transparent');
  });

  test('renders spinner with small size', () => {
    render(<Spinner size="sm" />);

    const spinner = screen.getByRole('status');
    expect(spinner).toHaveClass('w-4', 'h-4');
  });

  test('renders spinner with large size', () => {
    render(<Spinner size="lg" />);

    const spinner = screen.getByRole('status');
    expect(spinner).toHaveClass('w-8', 'h-8');
  });

  test('applies custom className', () => {
    render(<Spinner className="custom-class" />);

    const spinner = screen.getByRole('status');
    expect(spinner).toHaveClass('custom-class');
  });

  test('has correct accessibility attributes', () => {
    render(<Spinner />);

    const spinner = screen.getByRole('status');
    expect(spinner).toHaveAttribute('aria-label', 'Loading');
  });

  test('includes screen reader text', () => {
    render(<Spinner />);

    expect(screen.getByText('Loading...')).toHaveClass('sr-only');
  });

  test('combines size classes with custom className', () => {
    render(<Spinner size="lg" className="text-blue-500" />);

    const spinner = screen.getByRole('status');
    expect(spinner).toHaveClass('w-8', 'h-8', 'text-blue-500');
  });

  test('renders with proper border classes', () => {
    render(<Spinner />);

    const spinner = screen.getByRole('status');
    expect(spinner).toHaveClass('border-2');
    expect(spinner).toHaveClass('rounded-full');
  });
});