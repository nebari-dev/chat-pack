/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Download } from 'lucide-react';

import { type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/button';

import { getImageFileName, isImageDataUrl } from './images';

/**
 * The props for the `AnswerImage` component.
 */
type AnswerImageProps = {
  /**
   * The image as a `data:` URL. Anything else is reported as broken.
   */
  readonly src: unknown;

  readonly alt: string;
};

/**
 * A React component that renders an image from an agent, with a download link.
 */
export function AnswerImage(props: AnswerImageProps): ReactNode {
  const { src, alt } = props;

  // Keep the URL that failed, so that a new one is tried.
  const [failedSrc, setFailedSrc] = useState<string>();

  if (!isImageDataUrl(src) || src === failedSrc) {
    return <ImageNotice>This image could not be shown.</ImageNotice>;
  }

  return (
    <figure className="flex flex-col items-start gap-1">
      <img
        src={src}
        alt={alt}
        onError={() => setFailedSrc(src)}
        className="max-h-120 max-w-full rounded-lg border border-border object-contain"
      />
      <Button
        variant="ghost"
        size="sm"
        render={<a href={src} download={getImageFileName(src)} />}
      >
        <Download aria-hidden="true" />
        Download image
      </Button>
    </figure>
  );
}

/**
 * The props for the `ImageNotice` component.
 */
type ImageNoticeProps = {
  readonly children: ReactNode;
};

/**
 * A React component that renders a message in place of an image.
 */
export function ImageNotice(props: ImageNoticeProps): ReactNode {
  return (
    <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
      {props.children}
    </p>
  );
}
