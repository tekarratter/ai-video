// Everything a motion component needs:  import { Box, Fill, useClip } from '@engine';
export { Box, Fill, Picture, Video, Vector, drawShapes, loadPicture, pathLength, type BoxProps, type CSS, type Shape } from './box';
export { useClip, withClip, shifted, type Clip } from './clip';
export { clamp, clamp01, ease, easeOut, mix, ramp, rand, random, smooth, springAt, type SpringConfig } from './math';
export { alpha } from './css';
export { VN_SANS, VN_SERIF, VN_HAND, VN_MARKER, fontStack } from './fonts';
export type { Node } from '@motion-canvas/2d';
export { noiseTile, fillNoise } from './noise';
import { DependencyContext } from '@motion-canvas/core';
/** Hold the current frame of an export until `p` settles (loading a file). Call it from `show`, `css` or `draw`. */
export const collect = (p: Promise<unknown>) => { DependencyContext.collectPromise(p); };
import type { Node as MotionNode } from '@motion-canvas/2d';
/** A motion component: called once per clip with the clip's props, returns its node tree. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Component = (props: any) => MotionNode;
