import { fp } from '@forklaunch/core/persistence';
import { sqlBaseProperties } from '@launch-clinic/core';
import { freshUuid } from './freshUuid';

export const visitsBaseProperties = {
  ...sqlBaseProperties,
  id: fp.uuid().primary().onCreate(freshUuid).compliance('none')
};
