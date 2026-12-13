import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { mockUser } from './mocks/fixtures';

jest.mock('../api/authApi');
const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;

describe('Authentication Pages', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('validates login fields, toggles password visibility, and signs in', async () => {
    const user = userEvent.setup();
    mockedAuthApi.loginApi.mockResolvedValue({
      token: 'jwt-token-123',
      user: mockUser,
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<div>Home Redirected</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: /Log in/i }));
    expect(screen.getByText(/Email address is required/i)).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^Password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.type(screen.getByLabelText(/Email address/i), 'aarav@afterhours.test');
    await user.type(passwordInput, 'StrongPassword123');
    await user.click(screen.getByRole('button', { name: /Log in/i }));

    await waitFor(() => {
      expect(mockedAuthApi.loginApi).toHaveBeenCalledWith({
        email: 'aarav@afterhours.test',
        password: 'StrongPassword123',
      });
      expect(screen.getByText('Home Redirected')).toBeInTheDocument();
    });
  });

  it('enforces minimum password length on registration', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/register']}>
            <RegisterPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/Full name/i), 'Aarav Kulkarni');
    await user.type(screen.getByLabelText(/Email address/i), 'aarav@afterhours.test');
    await user.type(screen.getByLabelText(/^Password$/i), '1234');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(screen.getByText(/Password must be at least 8 characters/i)).toBeInTheDocument();
    expect(mockedAuthApi.registerApi).not.toHaveBeenCalled();
  });

  it('registers a valid new account and redirects user', async () => {
    const user = userEvent.setup();
    mockedAuthApi.registerApi.mockResolvedValue({
      token: 'jwt-new-user',
      user: mockUser,
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/register?redirect=%2Fdiscover']}>
            <Routes>
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/discover" element={<div>Discover Page Redirected</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/Full name/i), '  Aarav Kulkarni  ');
    await user.type(screen.getByLabelText(/Email address/i), 'aarav@afterhours.test');
    await user.type(screen.getByLabelText(/^Password$/i), 'StrongPassword123');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(mockedAuthApi.registerApi).toHaveBeenCalledWith({
        name: 'Aarav Kulkarni',
        email: 'aarav@afterhours.test',
        password: 'StrongPassword123',
      });
      expect(screen.getByText('Discover Page Redirected')).toBeInTheDocument();
    });
  });
});
