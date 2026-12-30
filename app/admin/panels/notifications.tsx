'use client';

import { CheckField, TextField } from '../components/field';
import MailNotReady from '../components/mail-not-ready';
import { Screen, Section } from '../components/screen';
import StoredForm from '../components/stored-form';
import { adminRequest } from '../admin-request';
import { useAction } from '../use-action';

type Notifications = {
  email: string | null;
  weeklySummary: boolean;
  updatedAt: string;
  /** The server has an address of its own, used while the owner has chosen none. */
  hasDefault: boolean;
  canSend: boolean;
};

const PATH = '/api/admin/notifications';

export default function NotificationsPanel() {
  return (
    <Screen title="Notifications" description="What the website mails to you, and where.">
      <StoredForm<Notifications> path={PATH} label="Save notifications">
        {({ value, change, problemOf }) => (
          <>
            {!value.canSend && <MailNotReady />}
            <Section
              title="Your address"
              description="Only you see it. When it changes, the earlier address gets a mail about it."
            >
              <TextField
                label="Email"
                type="email"
                value={value.email ?? ''}
                max={254}
                problem={problemOf('email')}
                hint={
                  value.hasDefault
                    ? 'When it is empty, the address that the server was set up with is used.'
                    : 'Nothing is mailed to you while it is empty.'
                }
                onChange={(email) => change({ email: email || null })}
              />
              <TestMail canSend={value.canSend} />
            </Section>
            <Section title="At once" description="These are always mailed, because they can’t wait.">
              <ul className="admin-plain-list is-wide">
                <li>A message from the contact form</li>
                <li>Every sign-in to the admin, with its time, IP address and place</li>
                <li>Somebody who had your password but not the code</li>
              </ul>
            </Section>
            <Section
              title="Once a week"
              description="Likes and comments on your projects, Journey threads and stories in one mail, on Mondays."
            >
              <div className="is-wide">
                <CheckField
                  label="Send me the weekly summary"
                  checked={value.weeklySummary}
                  onChange={(weeklySummary) => change({ weeklySummary })}
                />
                <small>A week in which nothing happened gets no mail.</small>
              </div>
            </Section>
          </>
        )}
      </StoredForm>
    </Screen>
  );
}

function TestMail({ canSend }: { canSend: boolean }) {
  const action = useAction();
  const send = () =>
    void action.run(async () => {
      await adminRequest(`${PATH}/test`, 'The test was not sent.', { method: 'POST', body: {} });
      return 'The test is on its way.';
    });
  return (
    <div className="is-wide">
      <button type="button" className="admin-button" disabled={!canSend || action.busy} onClick={send}>
        Send a test to the saved address
      </button>
      <p className="admin-save-error" role="alert">
        {action.error}
      </p>
      <p className="admin-save-notice" role="status">
        {action.notice}
      </p>
    </div>
  );
}
