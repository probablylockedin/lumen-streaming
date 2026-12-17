import React, { useState } from "react";
import { Aperture, BookOpen, Clapperboard, Film, Gamepad2, Tv } from "lucide-react";
import { getMediaDisplayTitle, getMediaMeta } from "../lib/mediaTypes.js";

function MediaIcon({ type, size = 24 }) {
  if (type === "TV") return <Tv size={size} strokeWidth={1.6} />;
  if (type === "MOVIE") return <Film size={size} strokeWidth={1.6} />;
  if (type === "BOOK") return <BookOpen size={size} strokeWidth={1.6} />;
  if (type === "MANGA") return <Clapperboard size={size} strokeWidth={1.6} />;
  if (type === "GAME") return <Gamepad2 size={size} strokeWidth={1.6} />;
  return <Aperture size={size} strokeWidth={1.6} />;
}

export function MediaPosterArt({ media, className = "", variant = "card" }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = !imgFailed
    ? media?.coverImage?.extraLarge || media?.coverImage?.large || media?.coverImage?.medium || ""
    : "";
  const title = getMediaDisplayTitle(media);
  const meta = getMediaMeta(media?.type);
  const [c1, c2] = media?.coverPalette || ["#131c2b", "#22344d"];
  const monogram = media?.monogram || title.slice(0, 2).toUpperCase();

  if (src) {
    return (
      <img
        className={className}
        src={src}
        alt={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div
      className={`editorial-poster-fallback editorial-poster-${variant} ${className}`}
      style={{
        background: `radial-gradient(circle at 80% 18%, ${c2}, transparent 62%), linear-gradient(155deg, ${c2} 0%, ${c1} 58%, #090e16 100%)`
      }}
      aria-label={title}
    >
      <div className="editorial-poster-top">
        <span className="editorial-poster-type">{meta.singular}</span>
        <MediaIcon type={media?.type} size={variant === "thumb" ? 13 : 16} />
      </div>
      {variant !== "thumb" && (
        <div className="editorial-poster-center" aria-hidden="true">
          <span>{monogram}</span>
        </div>
      )}
      {variant !== "thumb" && (
        <div className="editorial-poster-bottom">
          <strong>{title}</strong>
          {(media?.seasonYear || media?.format) && (
            <small>{[media.seasonYear, media.format?.replaceAll("_", " ")].filter(Boolean).join(" · ")}</small>
          )}
        </div>
      )}
    </div>
  );
}
