import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import * as eventsApi from '../api/eventsApi';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { DiscoverPage } from '../pages/DiscoverPage';
import { mockEvents } from './mocks/fixtures';

jest.mock('../api/eventsApi');
const mockedEventsApi = eventsApi as jest.Mocked<typeof eventsApi>;

describe('DiscoverPage Search & Filters', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockedEventsApi.searchEventsApi.mockResolvedValue(mockEvents);
  });

  it('loads events from URL query params, filters on submit, and shows empty state when none match', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/discover?category=Music']}>
            <DiscoverPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(mockedEventsApi.searchEventsApi).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'Music' })
      );
    });

    expect(screen.getByText('Midnight Analog Sessions')).toBeInTheDocument();

    mockedEventsApi.searchEventsApi.mockResolvedValueOnce([]);
    const searchInput = screen.getByLabelText(/Event name or keyword/i);
    await user.type(searchInput, 'NonexistentGig');
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }));

    await waitFor(() => {
      expect(screen.getByText(/No matching events found/i)).toBeInTheDocument();
    });
  });

  it('surfaces backend filter validation error details instead of masking them', async () => {
    mockedEventsApi.searchEventsApi.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'minPrice cannot be greater than maxPrice',
          },
        },
      },
    });

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/discover?minPrice=2000&maxPrice=500']}>
            <DiscoverPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Search unavailable/i)).toBeInTheDocument();
      expect(
        screen.getByText(/minPrice cannot be greater than maxPrice/i)
      ).toBeInTheDocument();
    });
  });
});
