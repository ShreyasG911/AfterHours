import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as adminApi from '../api/adminApi';
import * as authApi from '../api/authApi';
import { TOKEN_STORAGE_KEY } from '../api/client';
import * as eventsApi from '../api/eventsApi';
import { AdminRoute } from '../components/RouteGuards';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { AdminPage } from '../pages/AdminPage';
import { mockAdmin, mockBookings, mockEvents, mockUser } from './mocks/fixtures';

jest.mock('../api/authApi');
jest.mock('../api/adminApi');
jest.mock('../api/eventsApi');

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;
const mockedAdminApi = adminApi as jest.Mocked<typeof adminApi>;
const mockedEventsApi = eventsApi as jest.Mocked<typeof eventsApi>;

describe('AdminPage Dashboard & RBAC', () => {
  beforeEach(() => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt-token');
    mockedAuthApi.getMeApi.mockResolvedValue(mockAdmin);
    mockedAdminApi.getAdminOverviewApi.mockResolvedValue({
      totalEvents: 2,
      upcomingEvents: 2,
      totalBookings: 1,
      cancelledBookings: 0,
      ticketsSold: 173,
      totalAvailableSeats: 47,
      totalCapacitySeats: 220,
      grossRevenue: 192827,
    });
    mockedEventsApi.listEventsApi.mockResolvedValue(mockEvents);
    mockedAdminApi.getAdminBookingsApi.mockResolvedValue([
      {
        ...mockBookings[0],
        user: {
          id: mockUser.id,
          name: mockUser.name,
          email: mockUser.email,
          role: 'user',
        },
      },
    ]);
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('redirects non-admin users away from /admin', async () => {
    mockedAuthApi.getMeApi.mockResolvedValueOnce(mockUser);

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route path="/" element={<div>Home Access Denied</div>} />
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminPage />
                  </AdminRoute>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Home Access Denied')).toBeInTheDocument();
    });
  });

  it('renders KPI metrics, creates an event, adds seats, and views bookings ledger', async () => {
    const user = userEvent.setup();

    mockedEventsApi.createEventApi.mockResolvedValue({
      ...mockEvents[0],
      id: 'evt-new',
      eventCode: 'AH-MUS-909',
      name: 'Rooftop Jazz Collective',
    });
    mockedEventsApi.addEventSeatsApi.mockResolvedValue({
      ...mockEvents[0],
      totalSeats: 145,
      availableSeats: 67,
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>
            <AdminPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('173')).toBeInTheDocument();
      expect(screen.getByText('Midnight Analog Sessions')).toBeInTheDocument();
    });

    // Open Create Event modal and submit
    await user.click(screen.getByRole('button', { name: /Add Event/i }));
    await user.type(screen.getByLabelText(/Event code/i), 'AH-MUS-909');
    await user.type(screen.getByLabelText(/Event title/i), 'Rooftop Jazz Collective');
    await user.type(screen.getByLabelText(/Venue/i), 'Vault Terrace, Pune');
    await user.type(
      screen.getByLabelText(/Description/i),
      'Live quartet performance overlooking the city skyline.'
    );
    await user.click(screen.getByRole('button', { name: /Publish Event/i }));

    await waitFor(() => {
      expect(mockedEventsApi.createEventApi).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'AH-MUS-909',
          name: 'Rooftop Jazz Collective',
          venue: 'Vault Terrace, Pune',
        })
      );
    });

    // Open Add Seats modal
    await user.click(screen.getByRole('button', { name: /Add seats for Midnight Analog Sessions/i }));
    const seatsInput = screen.getByLabelText(/Additional seats to release/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '25');
    await user.click(screen.getByRole('button', { name: /Release Seats/i }));

    await waitFor(() => {
      expect(mockedEventsApi.addEventSeatsApi).toHaveBeenCalledWith('evt-1', 25);
    });

    // Switch to Bookings Ledger tab
    await user.click(screen.getByRole('tab', { name: /Bookings Ledger/i }));
    expect(screen.getByText('AH-26-ABCD1234')).toBeInTheDocument();
    expect(screen.getByText('Aarav Kulkarni')).toBeInTheDocument();

    // Switch to Ticket Check-In tab and verify a ticket pass
    const checkedInBooking = {
      ...mockBookings[0],
      passes: [
        {
          ...mockBookings[0].passes![0],
          checkedIn: true,
        },
        mockBookings[0].passes![1],
      ],
    };
    mockedAdminApi.verifyTicketApi.mockResolvedValue({
      valid: true,
      pass: checkedInBooking.passes[0],
      booking: checkedInBooking,
    });
    await user.click(screen.getByRole('tab', { name: /Ticket Check-In/i }));
    await user.type(
      screen.getByLabelText(/QR Payload or Ticket UUID/i),
      '11111111-1111-4111-8111-111111111111'
    );
    await user.click(screen.getByRole('button', { name: /Verify & Check In/i }));

    await waitFor(() => {
      expect(mockedAdminApi.verifyTicketApi).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111'
      );
      expect(screen.getByText(/Valid Ticket Checked In/i)).toBeInTheDocument();
    });

    // Returning to Bookings Ledger reflects the updated check-in status immediately
    await user.click(screen.getByRole('tab', { name: /Bookings Ledger/i }));
    expect(screen.getByText(/1\/2 checked in/i)).toBeInTheDocument();
  });

  it('edits and deletes events from the Admin Events console', async () => {
    const user = userEvent.setup();
    mockedEventsApi.updateEventApi.mockResolvedValue({
      ...mockEvents[0],
      name: 'Midnight Analog Sessions Vol. 2',
    });
    mockedEventsApi.deleteEventApi.mockResolvedValue(undefined);

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>
            <AdminPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Midnight Analog Sessions')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Edit Midnight Analog Sessions$/i }));
    const titleInput = screen.getByLabelText(/Event title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Midnight Analog Sessions Vol. 2');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(mockedEventsApi.updateEventApi).toHaveBeenCalledWith(
        'evt-1',
        expect.objectContaining({
          name: 'Midnight Analog Sessions Vol. 2',
        })
      );
    });

    await user.click(screen.getByRole('button', { name: /^Delete Midnight Analog Sessions$/i }));
    await user.click(screen.getByRole('button', { name: /Delete Event/i }));

    await waitFor(() => {
      expect(mockedEventsApi.deleteEventApi).toHaveBeenCalledWith('evt-1');
    });
  });
});
