import { bindRuntimeAuth, handlers, schemaValidator } from '@launch-clinic/core';
import { redactSensitiveText } from '@launch-clinic/monitoring';
import { assistantContract } from '../contracts/assistant.contract';
import { ci, tokens } from '../../bootstrapper';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const JWKS_PUBLIC_KEY_URL = ci.resolve(tokens.JWKS_PUBLIC_KEY_URL);

/**
 * Browser errors from the web app go to the service logs (and from there to
 * the error-rate alerts), with credentials and personal identifiers stripped
 * a second time on the server.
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
      'error.message': redactSensitiveText(report.message),
      'error.stack': report.stack ? redactSensitiveText(report.stack) : undefined,
      'client.component_stack': report.componentStack
        ? redactSensitiveText(report.componentStack)
        : undefined,
      'client.route': redactSensitiveText(report.route),
      'service.version': report.release
    });
    res.status(202).send('recorded');
  }
);
