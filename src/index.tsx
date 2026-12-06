import React from 'react';
import {
  defineExtension,
  type ExtensionDashboardProps,
  type ExtensionWindowProps,
} from '@grove/sdk';
import { PianoView } from './PianoView';

export default defineExtension({
  id: 'piano',
  DashboardView: ({ host }: ExtensionDashboardProps) => (
    <div className="flex h-full w-full items-center justify-center p-4">
      <PianoView onClose={() => void host.closeCurrentWindow()} />
    </div>
  ),
  windows: {
    piano: ({ host }: ExtensionWindowProps) => (
      <div className="flex h-full w-full items-center justify-center p-4">
        <PianoView onClose={() => void host.closeCurrentWindow()} />
      </div>
    ),
  },
});
