import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCurrentUser, login } from '../api/authApi';
import { ApiError } from '../api/http';
import { deferred, singleTenantUser } from '../test/fixtures';
import { LoginPage } from './LoginPage';

vi.mock('../api/authApi', () => ({ login: vi.fn(), getCurrentUser: vi.fn(), logout: vi.fn() }));

// A made-up value used only inside this test; it is never sent anywhere.
const FIXTURE_PASSWORD = 'fixture-value-123';

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), 'alice@example.test');
  await user.type(screen.getByLabelText('Password'), FIXTURE_PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
  return user;
}

describe('LoginPage', () => {
  it('signs in, then loads the current user', async () => {
    vi.mocked(login).mockResolvedValue();
    vi.mocked(getCurrentUser).mockResolvedValue(singleTenantUser);
    const onSignedIn = vi.fn();
    render(<LoginPage notice={null} onSignedIn={onSignedIn} />);

    await fillAndSubmit();

    expect(login).toHaveBeenCalledWith('alice@example.test', FIXTURE_PASSWORD);
    expect(onSignedIn).toHaveBeenCalledWith(singleTenantUser);
  });

  it('locks the form while signing in (state 2)', async () => {
    const pendingLogin = deferred<void>();
    vi.mocked(login).mockReturnValue(pendingLogin.promise);
    render(<LoginPage notice={null} onSignedIn={vi.fn()} />);

    await fillAndSubmit();

    expect(screen.getByRole('button', { name: /Signing in/ })).toBeDisabled();
    expect(screen.getByLabelText('Email')).toBeDisabled();
    expect(screen.getByLabelText('Password')).toBeDisabled();
  });

  it('shows one message for wrong credentials, then clears and focuses the password (state 3)', async () => {
    vi.mocked(login).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    render(<LoginPage notice={null} onSignedIn={vi.fn()} />);

    await fillAndSubmit();

    expect(await screen.findByText('Email or password is incorrect.')).toBeInTheDocument();
    const password = screen.getByLabelText('Password');
    expect(password).toHaveValue('');
    expect(password).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveValue('alice@example.test');
  });

  it('shows a connection error and offers "Try again" (state 5)', async () => {
    vi.mocked(login).mockRejectedValue(new ApiError(0, 'no response'));
    render(<LoginPage notice={null} onSignedIn={vi.fn()} />);

    await fillAndSubmit();

    expect(await screen.findByText("We couldn't reach the server.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect(screen.getByLabelText('Password')).toHaveValue(FIXTURE_PASSWORD);
  });

  it('shows the session-expired notice until the next attempt (state 4)', async () => {
    vi.mocked(login).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    render(<LoginPage notice="sessionExpired" onSignedIn={vi.fn()} />);
    expect(screen.getByText('Your session has expired.')).toBeInTheDocument();

    await fillAndSubmit();

    expect(screen.queryByText('Your session has expired.')).not.toBeInTheDocument();
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    render(<LoginPage notice={null} onSignedIn={vi.fn()} />);
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));

    expect(password).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('has no registration link', () => {
    render(<LoginPage notice={null} onSignedIn={vi.fn()} />);
    expect(screen.queryByText(/sign up|register|create account/i)).not.toBeInTheDocument();
  });
});
