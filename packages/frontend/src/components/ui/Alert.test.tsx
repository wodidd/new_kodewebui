import { render, screen } from '@testing-library/react';
import { Alert } from './Alert';

describe('Alert Component', () => {
  test('renders alert with default variant', () => {
    render(<Alert>Test message</Alert>);

    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(alert).toHaveTextContent('Test message');
    expect(alert).toHaveClass('bg-blue-50');
    expect(alert).toHaveClass('text-blue-800');
    expect(alert).toHaveClass('border-blue-200');
  });

  test('renders alert with destructive variant', () => {
    render(<Alert variant="destructive">Error message</Alert>);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Error message');
    expect(alert).toHaveClass('bg-red-50');
    expect(alert).toHaveClass('text-red-800');
    expect(alert).toHaveClass('border-red-200');
  });

  test('applies custom className', () => {
    render(<Alert className="custom-class">Test</Alert>);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass('custom-class');
  });

  test('renders with children', () => {
    render(
      <Alert>
        <h3>Alert Title</h3>
        <p>Alert description</p>
      </Alert>
    );

    expect(screen.getByText('Alert Title')).toBeInTheDocument();
    expect(screen.getByText('Alert description')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toContainElement(screen.getByText('Alert Title'));
  });

  test('has correct accessibility role', () => {
    render(<Alert>Test</Alert>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  test('applies base styles correctly', () => {
    render(<Alert>Test</Alert>);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass('p-4');
    expect(alert).toHaveClass('rounded-md');
    expect(alert).toHaveClass('border');
  });

  test('combines variant and custom classes', () => {
    render(
      <Alert variant="destructive" className="my-custom-class">
        Test
      </Alert>
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass('bg-red-50');
    expect(alert).toHaveClass('my-custom-class');
  });
});