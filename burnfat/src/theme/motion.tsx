import { forwardRef } from 'react';
import Fade, { type FadeProps } from '@mui/material/Fade';
import useMediaQuery from '@mui/material/useMediaQuery';
import { motionMs } from './tokens';

/** Single-shot opacity fade. No slide, zoom, or transform. */
export const ConstitutionFade = forwardRef<HTMLDivElement, FadeProps>(function ConstitutionFade(props, ref) {
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');
  const timeout = reduce ? 0 : (props.timeout ?? { enter: motionMs.enter, exit: motionMs.exit });
  return <Fade ref={ref} {...props} timeout={timeout} easing={props.easing ?? motionMs.easing} />;
});
