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

describe('MyTicketsPage Digital Passes, QR Codes, PDF & Cancellation', () => {
  beforeEach(() => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-jwt-token');
    mockedAuthApi.getMeApi.mockResolvedValue(mockUser);
    mockedBookingsApi.getMyBookingsApi.mockResolvedValue(mockBookings);
    mockedBookingsApi.downloadBookingPdfApi.mockResolvedValue(undefined);
    mockedBookingsApi.resendBookingEmailApi.mockResolvedValue({
      status: 'sent',
      recipient: mockUser.email,
      attachmentCount: 3,
    });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders individual UUID passes with QR codes, supports PDF/email actions, and cancels via native dialog', async () => {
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
    expect(screen.getByText('11111111-1111-4111-8111-111111111111')).toBeInTheDocument();
    expect(screen.getByText('22222222-2222-4222-8222-222222222222')).toBeInTheDocument();
    expect(
      screen.getByAltText(/QR code for Pass 1 \(11111111-1111-4111-8111-111111111111\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Ticket PDF & QR codes emailed to aarav@afterhours.test/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Download PDF tickets for Midnight Analog Sessions/i })
    );
    expect(mockedBookingsApi.downloadBookingPdfApi).toHaveBeenCalledWith(
      'bk-1',
      'AH-26-ABCD1234'
    );

    await user.click(
      screen.getByRole('button', { name: /Resend ticket email for Midnight Analog Sessions/i })
    );
    expect(mockedBookingsApi.resendBookingEmailApi).toHaveBeenCalledWith('bk-1');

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
