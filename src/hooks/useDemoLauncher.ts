// ============================================================================
// DEMO LAUNCHER
//
// Loads the faceoff-to-finish demonstration and plays it in 3D. The caller must
// stay mounted after it closes: playback starts on the render AFTER the new
// document and Preview mode are committed.
// ============================================================================

import { useEffect, useState } from 'react';
import { fitRegionCamera } from '@/camera/cameraMath';
import { loadBoard3D } from '@/render3d/loadBoard3D';
import { useAppServices, useAppState, useCommands } from './useAppState';
import { useEditorRuntime } from './useEditorRuntime';

export function useDemoLauncher(close: () => void) {
  const { state } = useAppState();
  const commands = useCommands();
  const { camera } = useEditorRuntime();
  const { announcer } = useAppServices();
  const [loading, setLoading] = useState(false);
  const [startPending, setStartPending] = useState(false);

  useEffect(() => {
    if (!startPending || state.ui.mode !== 'preview') return;
    setStartPending(false);
    camera.setCamera(fitRegionCamera(
      { x: 675, y: 180, width: 300, height: 180 }, camera.viewport,
      { ...camera.camera, rotation: 0, tilt: 0.65 }
    ));
    commands.requestPlaybackStart();
  }, [startPending, state.ui.mode, camera, commands]);

  const watch = async () => {
    if (loading) return;
    setLoading(true);
    try {
      // Fetch the graphics and models before replacing the board or starting
      // the clock, so a cold load cannot skip the faceoff introduction.
      await loadBoard3D();
      const { loadModel } = await import('@/render3d/modelCache');
      await Promise.all([loadModel('skater'), loadModel('goalie')]);
      close();
      const result = await commands.loadFormation('showcase-faceoff');
      if (result.status !== 'done') return;
      commands.setMode('preview');
      setStartPending(true);
    } catch (error) {
      console.error('Could not launch 3D demo', error);
      announcer.announce('The 3D demo could not load. Choose Edit demo to open it on the flat rink.');
    } finally {
      setLoading(false);
    }
  };

  return { loading, watch };
}
