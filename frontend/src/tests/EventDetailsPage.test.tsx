import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as authApi from '../api/authApi';
import * as bookingsApi from '../api/bookingsApi';
import { TOKEN_STORAGE_KEY } from '../api/client';
import * as eventsApi from '../api/eventsApi';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { mockBookings, mockEvents, mockUser } from './mocks/fixtures';

jest.mock('../api/authApi');
jest.mock('../api/eventsApi');
jest.mock('../api/bookingsApi');

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;
const mockedEventsApi = eventsApi as jest.Mocked<typeof eventsApi>;
const mockedBookingsApi = bookingsApi as jest.Mocked<typeof bookingsApi>;

describe('EventDetailsPage Booking Flow', () => {
  beforeEach(() => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-jwt-token');
    mockedAuthApi.getMeApi.mockResolvedValue(mockUser);
    mockedEventsApi.getEventByIdApi.mockResolvedValue({
      event: { ...mockEvents[0] },
      relatedEvents: [mockEvents[1]],
    });
    mockedBookingsApi.bookTicketsApi.mockResolvedValue(mockBookings[0]);
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('updates total price with quantity stepper and completes ticket booking', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/events/evt-1']}>
            <Routes>
              <Route path="/events/:id" element={<EventDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /Midnight Analog Sessions/i })).toBeInTheDocument();
    });

    expect(screen.getByTestId('total-price')).toHaveTextContent('₹1,499');

    await user.click(screen.getByRole('button', { name: /Increase ticket quantity/i }));
    expect(screen.getByTestId('ticket-quantity')).toHaveTextContent('2');
    expect(screen.getByTestId('total-price')).toHaveTextContent('₹2,998');

    await user.click(screen.getByRole('button', { name: /Book 2 Tickets/i }));

    await waitFor(() => {
      expect(mockedBookingsApi.bookTicketsApi).toHaveBeenCalledWith('evt-1', 2);
      expect(screen.getByText(/Booking confirmed: AH-26-ABCD1234/i)).toBeInTheDocument();
    });
  });

  it('disables booking when an event is sold out', async () => {
    mockedEventsApi.getEventByIdApi.mockResolvedValueOnce({
      event: { ...mockEvents[0], availableSeats: 0 },
      relatedEvents: [],
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/events/evt-1']}>
            <Routes>
              <Route path="/events/:id" element={<EventDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Sold Out/i })).toBeDisabled();
    });
  });

  it('refreshes live seat availability when a booking fails due to concurrent seat changes', async () => {
    const user = userEvent.setup();
    mockedEventsApi.getEventByIdApi
      .mockResolvedValueOnce({
        event: { ...mockEvents[0], availableSeats: 4 },
        relatedEvents: [],
      })
      .mockResolvedValueOnce({
        event: { ...mockEvents[0], availableSeats: 1 },
        relatedEvents: [],
      });
    mockedBookingsApi.bookTicketsApi.mockRejectedValueOnce(
      new Error('Only 1 seat(s) remaining for this event')
    );

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/events/evt-1']}>
            <Routes>
              <Route path="/events/:id" element={<EventDetailsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('remaining-seats')).toHaveTextContent('4');
    });

    await user.click(screen.getByRole('button', { name: /Increase ticket quantity/i }));
    await user.click(screen.getByRole('button', { name: /Book 2 Tickets/i }));

    await waitFor(() => {
      expect(screen.getByText(/Only 1 seat\(s\) remaining for this event/i)).toBeInTheDocument();
      expect(mockedEventsApi.getEventByIdApi).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('remaining-seats')).toHaveTextContent('1');
      expect(screen.getByTestId('ticket-quantity')).toHaveTextContent('1');
    });
  });
});
