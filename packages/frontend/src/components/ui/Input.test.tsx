import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Input } from './Input';

describe('Input Component', () => {
  test('renders input with default styling', () => {
    render(<Input placeholder="Enter text" />);

    const input = screen.getByPlaceholderText('Enter text');
    expect(input).toBeInTheDocument();
    expect(input).toHaveClass('border-input');
    expect(input).toHaveClass('focus-visible:ring-ring');
  });

  test('handles user input correctly', async () => {
    const user = userEvent.setup();
    render(<Input />);

    const input = screen.getByRole('textbox');
    await user.type(input, 'Hello World');

    expect(input).toHaveValue('Hello World');
  });

  test('handles onChange event', () => {
    const handleChange = jest.fn();
    render(<Input onChange={handleChange} />);

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'test' } });

    expect(handleChange).toHaveBeenCalledTimes(1);
  });

  test('applies custom className', () => {
    render(<Input className="custom-class" />);
    expect(screen.getByRole('textbox')).toHaveClass('custom-class');
  });

  test('passes additional props to input element', () => {
    render(<Input type="password" disabled maxLength={10} />);

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toBeDisabled();
    expect(input).toHaveAttribute('maxLength', '10');
  });

  test('renders error message when error prop is provided', () => {
    const errorMessage = 'This field is required';
    render(<Input error={errorMessage} />);

    expect(screen.getByText(errorMessage)).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveClass('border-error');
  });

  test('does not render error message when error prop is not provided', () => {
    render(<Input />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('error styling is not applied when no error prop', () => {
    render(<Input />);
    expect(screen.getByRole('textbox')).not.toHaveClass('border-error');
  });

  test('forwards ref correctly', () => {
    const ref = jest.fn();
    render(<Input ref={ref} />);

    expect(ref).toHaveBeenCalledWith(expect.any(HTMLInputElement));
  });

  test('handles different input types', () => {
    render(<Input type="email" />);
    expect(screen.getByRole('textbox')).toHaveAttribute('type', 'email');

    // Note: getByRole with type="number" might need different handling
    render(<Input type="number" />);
    const numberInput = screen.getByDisplayValue('');
    expect(numberInput).toHaveAttribute('type', 'number');
  });
});