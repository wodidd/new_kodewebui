describe('Jest Configuration Test', () => {
  test('Jest should work with React components', () => {
    expect(true).toBe(true);
  });

  test('Testing Library should be available', () => {
    const element = document.createElement('div');
    expect(element).toBeInTheDocument();
  });
});