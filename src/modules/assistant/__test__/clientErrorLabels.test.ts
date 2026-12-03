import { describe, expect, it } from 'vitest';
import {
  errorTypeName,
  releaseLabel
} from '../domain/utils/clientErrorLabels.util';

describe('client error report labels', () => {
  it('keeps error class names', () => {
    expect(errorTypeName('TypeError')).toBe('TypeError');
    expect(errorTypeName('ChunkLoadError')).toBe('ChunkLoadError');
  });

  it('drops free text sent as the error type', () => {
    expect(errorTypeName('Jane Doe 1980-02-03')).toBe('Error');
    expect(errorTypeName('jane@example.com')).toBe('Error');
  });

  it('keeps version labels and drops anything else', () => {
    expect(releaseLabel('1.4.2+abc123')).toBe('1.4.2+abc123');
    expect(releaseLabel(undefined)).toBeUndefined();
    expect(releaseLabel('patient Jane Doe')).toBe('unknown');
  });
});
