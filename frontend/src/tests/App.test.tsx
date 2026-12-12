import { render, screen } from '@testing-library/react';
import { App } from '../App';

describe('Frontend initialization shell', () => {
  it('renders AFTERHOURS brand identity', () => {
    render(<App />);
    expect(screen.getByText('AFTERHOURS')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /live culture, curated\./i })).toBeInTheDocument();
  });
});
