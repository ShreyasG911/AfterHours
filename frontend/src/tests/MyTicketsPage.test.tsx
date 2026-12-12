import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import * as authApi from '../api/authApi';
import * as bookingsApi from '../api/bookingsApi';
import { TOKEN_STORAGE_KEY } from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { MyTicketsPage } from '../pages/MyTicketsPage';
import { mockBookings, mockUser } from './mocks/fixtures';

jest.mock('../api/authApi');
jest.mock('../api/bookingsApi');

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;
const mockedBookingsApi = bookingsApi as jest.Mocked<typeof bookingsApi>;

describe('MyTicketsPage Digital Passes & Cancellation', () => {
  beforeEach(() => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-jwt-token');
    mockedAuthApi.getMeApi.mockResolvedValue(mockUser);
    mockedBookingsApi.getMyBookingsApi.mockResolvedValue(mockBookings);
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders upcoming and past tabs, pass disclaimer, and cancels via native dialog', async () => {
    const user = userEvent.setup();
    mockedBookingsApi.cancelBookingApi.mockResolvedValue({
      ...mockBookings[0],
      status: 'cancelled',
      cancelledAt: new Date().toISOString(),
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>
            <MyTicketsPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Midnight Analog Sessions')).toBeInTheDocument();
    });

    expect(screen.getByText('AH-26-ABCD1234')).toBeInTheDocument();
    expect(
      screen.getByText(/Visual pass identifier only — not a scannable entry credential/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Cancel booking for Midnight Analog Sessions/i })
    );
    expect(screen.getByRole('heading', { name: /Cancel this booking\?/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirm Cancellation/i }));

    await waitFor(() => {
      expect(mockedBookingsApi.cancelBookingApi).toHaveBeenCalledWith('bk-1');
    });

    await user.click(screen.getByRole('tab', { name: /Cancelled/i }));
    expect(screen.getByText('Midnight Analog Sessions')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Past/i }));
    expect(screen.getByText('Cellar Comedy Throwback')).toBeInTheDocument();
  });
});
