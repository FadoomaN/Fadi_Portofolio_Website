/** Says why nothing is mailed, on every page that promises mail. */
export default function MailNotReady() {
  return (
    <p className="content-message" role="status">
      The server can’t send mail yet. It needs the key of the mail service, RESEND_API_KEY. Everything here can still be
      saved.
    </p>
  );
}
