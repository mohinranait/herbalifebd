'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import { YouTubeVideo, youTubeEmbedUrl, youTubeThumbnail } from '@/lib/youtube';

/** The YouTube player itself. Fills its (relative) parent and starts right away. */
export const YouTubeFrame = ({ videoId, title }: { videoId: string; title: string }) => (
  <iframe
    src={youTubeEmbedUrl(videoId)}
    title={title}
    allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share"
    referrerPolicy="strict-origin-when-cross-origin"
    allowFullScreen
    className="absolute inset-0 h-full w-full border-0"
  />
);

type Props = {
  video: YouTubeVideo;
  title: string;
  playing: boolean;
  onPlay: () => void;
};

/**
 * Cover picture with a large play button. YouTube's own (heavy) player is only
 * loaded once the visitor presses play, so the page itself stays fast.
 */
const YouTubePlayer = ({ video, title, playing, onPlay }: Props) => {
  const [hasMaxCover, setHasMaxCover] = useState(true);

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-xl bg-black',
        video.isShort ? 'mx-auto aspect-[9/16] max-w-[320px]' : 'aspect-video'
      )}
    >
      {playing ? (
        <YouTubeFrame videoId={video.id} title={title} />
      ) : (
        <button
          type="button"
          onClick={onPlay}
          aria-label={`ভিডিও চালু করুন: ${title}`}
          className="group absolute inset-0 h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-brand"
        >
          <Image
            src={youTubeThumbnail(video.id, hasMaxCover ? 'max' : 'hq')}
            onError={() => setHasMaxCover(false)}
            alt=""
            fill
            sizes="(max-width: 1024px) 100vw, 720px"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/10" />

          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-600 text-white shadow-lg ring-8 ring-white/25 transition-transform group-hover:scale-110 sm:h-20 sm:w-20">
            <Play className="ml-1 h-7 w-7 fill-current sm:h-9 sm:w-9" />
          </span>

          <span className="absolute inset-x-0 bottom-0 p-3 text-center text-sm font-bold text-white sm:p-4 sm:text-base">
            ভিডিওটি দেখতে এখানে চাপুন
          </span>
        </button>
      )}
    </div>
  );
};

export default YouTubePlayer;
