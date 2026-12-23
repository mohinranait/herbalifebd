'use client';

import { useState } from 'react';
import YouTubePlayer from '@/components/shared/YouTubePlayer';
import { parseYouTubeUrl } from '@/lib/youtube';
import VideoPlayer from './VideoPlayer';

type Props = {
  url: string;
  title: string;
  /** Pass both to control playback from outside (one video at a time on a page) */
  playing?: boolean;
  onPlay?: () => void;
};

const VideoSection = ({ url, title, playing, onPlay }: Props) => {
  const [started, setStarted] = useState(false);
  const video = parseYouTubeUrl(url);

  // Not a YouTube link: leave it to the generic player
  if (!video) {
    return (
      <div className="relative aspect-video overflow-hidden rounded-xl bg-black">
        <VideoPlayer src={url} controls className="h-full w-full" />
      </div>
    );
  }

  return (
    <YouTubePlayer
      video={video}
      title={title}
      playing={playing ?? started}
      onPlay={onPlay ?? (() => setStarted(true))}
    />
  );
};

export default VideoSection;
