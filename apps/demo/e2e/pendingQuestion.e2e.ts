// A question asked before the visitor's AI is connected waits for the connection, and a second question stays in
// the question box with Send held until the first one goes out, so it never takes the first one's place. In the
// search bar, text changed while the first question waits names the waiting question on the result card. A played
// wallet holds its connect until the test approves it, as the wallet's window does while the visitor reads it.

import { expect, test } from '@playwright/test';

interface Played {
  messages: { content: unknown }[];
}

interface PlayedWindow extends Window {
  approve: () => void;
  asked: string[];
}

test('a second question before the connection stays in the box until the first one is answered', async ({ page }) => {
  await page.addInitScript(() => {
    const link = { connected: true, providerName: 'Claude', model: 'claude-test' };
    const asked: string[] = [];
    let approve: () => void = () => undefined;
    const approved = new Promise((resolve) => {
      approve = () => resolve(link);
    });
    const answers = ['The first answer.', 'The second answer.'];
    Object.assign(window, {
      asked,
      approve: () => approve(),
      aiwallet: {
        isAIWallet: true,
        host: 'extension',
        onLink: () => () => undefined,
        request: async (method: string, params: Played, onEvent?: (event: unknown) => void) => {
          if (method === 'status') {
            return { connected: false };
          }
          if (method === 'connect') {
            return approved;
          }
          if (method !== 'chat') {
            return {};
          }
          asked.push(JSON.stringify(params.messages.at(-1)?.content));
          const content = answers[asked.length - 1];
          onEvent?.({ kind: 'start', providerName: 'Claude', model: 'claude-test' });
          onEvent?.({ kind: 'text', delta: content });
          return { message: { role: 'assistant', content }, finishReason: 'stop', model: 'claude-test' };
        },
      },
    });
  });
  await page.goto('/?module=inline');
  const field = page.locator('.aic-field-input');
  const send = page.getByRole('button', { name: 'Send' });
  const questions = page.locator('.aic-question');
  await field.fill('hello');
  await field.press('Enter');
  await expect(questions).toHaveText('Your question: hello');

  await field.fill('hi');
  await expect(send).toBeDisabled();
  await field.press('Enter');
  await expect(questions).toHaveText('Your question: hello');
  await expect(field).toHaveValue('hi');

  await page.evaluate(() => (window as unknown as PlayedWindow).approve());
  await expect(page.locator('.aic-answer')).toHaveText('The first answer.');
  await expect(field).toHaveValue('hi');
  await send.click();
  await expect(questions).toHaveText(['Your question: hello', 'Your question: hi']);
  await expect(page.locator('.aic-answer')).toHaveText(['The first answer.', 'The second answer.']);
  const asked = await page.evaluate(() => (window as unknown as PlayedWindow).asked);
  expect(asked).toHaveLength(2);
  expect(asked[0]).toContain('hello');
  expect(asked[1]).toContain('hi');
});

test('text changed in the search bar while the question waits keeps the waiting question on the card', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const link = { connected: true, providerName: 'Claude', model: 'claude-test' };
    const asked: string[] = [];
    let approve: () => void = () => undefined;
    const approved = new Promise((resolve) => {
      approve = () => resolve(link);
    });
    const answers = ['The first answer.', 'The second answer.'];
    Object.assign(window, {
      asked,
      approve: () => approve(),
      aiwallet: {
        isAIWallet: true,
        host: 'extension',
        onLink: () => () => undefined,
        request: async (method: string, params: Played, onEvent?: (event: unknown) => void) => {
          if (method === 'status') {
            return { connected: false };
          }
          if (method === 'connect') {
            return approved;
          }
          if (method !== 'chat') {
            return {};
          }
          asked.push(JSON.stringify(params.messages.at(-1)?.content));
          const content = answers[asked.length - 1];
          onEvent?.({ kind: 'start', providerName: 'Claude', model: 'claude-test' });
          onEvent?.({ kind: 'text', delta: content });
          return { message: { role: 'assistant', content }, finishReason: 'stop', model: 'claude-test' };
        },
      },
    });
  });
  await page.goto('/?module=search');
  const field = page.locator('.aic-search-input');
  const result = page.locator('.aic-search-result');
  await field.fill('A calm book');
  await field.press('Enter');
  await expect(result.locator('.aic-question')).toHaveCount(0);

  await field.fill('A thriller');
  await expect(result.locator('.aic-question')).toHaveText('Your question: A calm book');

  await page.evaluate(() => (window as unknown as PlayedWindow).approve());
  await expect(result.locator('.aic-answer')).toHaveText('The first answer.');
  await expect(result.locator('.aic-question')).toHaveText('Your question: A calm book');
  await expect(field).toHaveValue('A thriller');

  await field.press('Enter');
  await expect(result.locator('.aic-answer')).toHaveText('The second answer.');
  await expect(result.locator('.aic-question')).toHaveCount(0);
  const asked = await page.evaluate(() => (window as unknown as PlayedWindow).asked);
  expect(asked).toHaveLength(2);
  expect(asked[0]).toContain('A calm book');
  expect(asked[1]).toContain('A thriller');
});
