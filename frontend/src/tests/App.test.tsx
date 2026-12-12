import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as eventsApi from '../api/eventsApi';
import { Layout } from '../components/Layout';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { HomePage } from '../pages/HomePage';
import { mockEvents } from './mocks/fixtures';

jest.mock('../api/eventsApi');

const mockedEventsApi = eventsApi as jest.Mocked<typeof eventsApi>;

describe('HomePage Discovery Experience', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockedEventsApi.listEventsApi.mockResolvedValue(mockEvents);
    mockedEventsApi.searchEventsApi.mockResolvedValue([mockEvents[0]]);
  });

  it('renders featured hero, categories, trending rail, moods, and collections', async () => {
    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>
            <Layout>
              <HomePage />
            </Layout>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /Midnight Analog Sessions/i })
      ).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: /Browse by Category/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Trending Now/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Explore by Mood/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Curated Collections/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /The Weekend Edit/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Pune's Best Events/i })).toBeInTheDocument();
  });
});
