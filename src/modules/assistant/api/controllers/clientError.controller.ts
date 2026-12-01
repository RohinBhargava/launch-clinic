import { createHash } from 'node:crypto';
import { bindRuntimeAuth, handlers, schemaValidator } from '@launch-clinic/core';
import { redactSensitiveText } from '@launch-clinic/monitoring';
import { assistantContract } from '../contracts/assistant.contract';
import { ci, tokens } from '../../bootstrapper';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const JWKS_PUBLIC_KEY_URL = ci.resolve(tokens.JWKS_PUBLIC_KEY_URL);

/** Only the code locations of a stack ("at f (file:line:col)"), never its message text. */
function stackFrames(stack: string | undefined): string | undefined {
  if (!stack) return undefined;
  const frames = stack
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^at\s|@/.test(line))
    .map((line) => redactSensitiveText(line))
    .slice(0, 30);
  return frames.length ? frames.join('\n') : undefined;
}

/**
 * Browser errors from the web app go to the service logs (and from there to
 * the error-rate alerts). Error messages can quote what was on screen, so
 * they are not logged: only a fingerprint to group repeats, the error type
 * and the code locations.
 */
export const reportClientError = handlers.post(
  schemaValidator,
  assistantContract.clientError.path,
  bindRuntimeAuth(assistantContract.clientError.details, {
    jwksPublicKeyUrl: JWKS_PUBLIC_KEY_URL
  }),
  async (req, res) => {
    const report = req.body;
    openTelemetryCollector.error('Web app error', {
      'event.name': 'client_error',
      'client.error.kind': report.kind,
      'error.type': report.name,
      'error.fingerprint': createHash('sha256')
        .update(`${report.name}:${report.message}`)
        .digest('hex')
        .slice(0, 16),
      'error.stack': stackFrames(report.stack),
      'client.component_stack': stackFrames(report.componentStack),
      'client.route': redactSensitiveText(report.route),
      'service.version': report.release
    });
    res.status(202).send('recorded');
  }
);
