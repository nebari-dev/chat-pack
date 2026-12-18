/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as agui from '@ag-ui/core';

import type { ReactNode } from 'react';

import { EChartRenderer } from '@/components/charts/echartrenderer';

import { LeafletRenderer } from '@/components/maps/leafletrenderer';

import { AnswerImage, ImageNotice } from './answerimage';
import { Sources } from './sourcelist';
import { SOURCES_ACTIVITY_TYPE } from './sources';

/**
 * A react component that renders an ag-ui `ActivityMessage`.
 */
export function ActivityMessage(props: ActivityMessage.Props): ReactNode {
  // Extract the props.
  const { message } = props;

  // Create the variable to hold the generated content.
  let content: ReactNode;

  // Dipspatch on the message activity type.
  switch (message.activityType) {
    case 'application/json+echart':
      content = (
        <EChartRenderer
          className="h-96 rounded-lg border border-border bg-card p-6"
          option={message.content}
        />
      );
      break;
    case 'application/json+leaflet':
      content = (
        <LeafletRenderer
          className="h-120 overflow-hidden rounded-lg border border-border"
          center={message.content.center}
          features={message.content.features}
        />
      );
      break;
    case 'pydantic_ai_file':
      content = <AnswerImage src={message.content.url} alt="Generated image" />;
      break;
    case 'application/json+image-error':
      content = (
        <ImageNotice>
          The agent made an image that is too large to show.
        </ImageNotice>
      );
      break;
    case SOURCES_ACTIVITY_TYPE:
      content = <Sources content={message.content} />;
      break;
    default:
      // ignore other activity types for now
      console.log(`Ignoring activity type: ${message.activityType}`);
      content = null;
      break;
  }

  // Return the rendered component.
  return content;
}

/**
 * The namespace for the `ActivityMessage` statics.
 */
export namespace ActivityMessage {
  /**
   * A type alias for the `ActivityMessage` props.
   */
  export type Props = {
    /**
     * The ag-ui activity message to render.
     */
    readonly message: agui.ActivityMessage;
  };
}
