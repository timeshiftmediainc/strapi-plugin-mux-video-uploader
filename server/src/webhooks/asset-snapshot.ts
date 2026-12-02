import type Mux from '@mux/ts';

/** `error_message` is a 255-character column; a longer write would fail and Mux would retry for 24 h. */
const ERROR_MESSAGE_MAX_LENGTH = 255;

/** How a Mux asset's `errors` read in `error_message`. */
export const assetErrorMessage = (errors?: Mux.Video.Assets.Asset['errors']) =>
  `${errors?.type ?? 'error'}: ${errors?.messages?.[0] || ''}`.slice(0, ERROR_MESSAGE_MAX_LENGTH);

type PlaybackId = { id?: string; policy?: string };

/**
 * The playback ID a mux-asset stores. An asset can have several, such as one signed and one public: the
 * signed one wins, then a public one, then whatever comes first. Every ID stays in `asset_data`.
 */
export const pickPlaybackId = (playbackIds?: PlaybackId[] | null): PlaybackId | undefined => {
  const ids = (playbackIds ?? []).filter((playback) => playback?.id);
  return ids.find((p) => p.policy === 'signed') ?? ids.find((p) => p.policy === 'public') ?? ids[0];
};

/**
 * The mux-asset columns that mirror the Mux asset. Safe for assets without playback IDs or a duration.
 *
 * `signed` follows the stored playback ID's policy, so the admin player asks for tokens exactly when that
 * ID needs them. Without a playback ID it's left alone: "Create playback ID" uses it to pick the policy.
 *
 * An errored asset also gets its `error_message`: `video.asset.errored` finds no row when it arrives
 * before `video.upload.asset_created`, and the read after that one is what records it.
 */
export const snapshotFromAsset = (asset: Mux.Video.Assets.Asset) => {
  const playback = pickPlaybackId(asset.playback_ids);
  return {
    playback_id: playback?.id ?? null,
    ...(playback ? { signed: playback.policy === 'signed' } : {}),
    duration: asset.duration ?? null,
    aspect_ratio: asset.aspect_ratio ?? null,
    isReady: asset.status === 'ready',
    asset_data: asset,
    ...(asset.status === 'errored' ? { error_message: assetErrorMessage(asset.errors) } : {}),
  };
};
