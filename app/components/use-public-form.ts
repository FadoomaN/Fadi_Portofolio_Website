import { useState, type FormEvent } from 'react';
import { fetchAnswer } from '@/app/fetch-answer';

function send(address: string, fields: object, refused: string) {
  const request = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  };
  return fetchAnswer(address, request, refused);
}

/** Sends a form that anyone can fill in, together with Cloudflare's answer that a person did. */
export function usePublicForm(address: string, refused: string) {
  // Cloudflare is asked only when somebody uses the form, not for everyone who reads the page.
  const [isUsed, setIsUsed] = useState(false);
  const [token, setToken] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [problem, setProblem] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setIsSending(true);
    setIsSent(false);
    setProblem('');
    try {
      await send(address, { ...Object.fromEntries(new FormData(form)), turnstileToken: token }, refused);
      form.reset();
      setIsSent(true);
    } catch (reason) {
      setProblem((reason as Error).message);
    } finally {
      // Every check from Cloudflare can be used once.
      setToken('');
      setAttempts((count) => count + 1);
      setIsSending(false);
    }
  };

  const startCheck = () => setIsUsed(true);

  return { isUsed, startCheck, token, setToken, attempts, isSending, isSent, problem, submit };
}
