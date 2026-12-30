import { useEffect, useState } from 'react';
import type { Job } from '../data/types';
import { shareText } from '../lib/insights';
import { postLink, sharePicture } from '../lib/share';
import { shareUrl } from '../lib/url';
import type { FigureScene } from '../scene/figure';
import { Modal } from './Modal';

interface Props {
  job: Job;
  name: string;
  scene: FigureScene | null;
  onClose: () => void;
}

type Way = 'share' | 'copy' | 'open';

export function ShareDialog({ job, name, scene, onClose }: Props) {
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState('');
  const [failed, setFailed] = useState(false);
  const text = shareText(job, name);
  const link = shareUrl(job);

  useEffect(() => {
    let url = '';
    let live = true;
    sharePicture(scene, job, name)
      .then((blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setPicture({ blob, url });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [scene, job, name]);

  const file = picture && new File([picture.blob], 'my-job.png', { type: 'image/png' });
  const way: Way =
    file && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })
      ? 'share'
      : typeof ClipboardItem !== 'undefined' && 'clipboard' in navigator
        ? 'copy'
        : 'open';

  const post = async () => {
    const x = () => window.open(postLink(text, link), '_blank', 'noopener');
    if (way === 'share') {
      try {
        await navigator.share({ files: [file!], text: `${text} ${link}` });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') x();
      }
      return;
    }
    if (way === 'copy' && picture) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture.blob })]);
        setNote('Picture copied. Paste it into the post.');
      } catch {
        setNote('Copying did not work here. Save the picture and add it to the post.');
      }
    }
    x();
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setNote('Link copied.');
    } catch {
      setNote(link);
    }
  };

  const label = { share: 'Share it', copy: 'Copy picture and open X', open: 'Open X' }[way];
  const hint = {
    share: 'Pick an app. The picture goes along with the post.',
    copy: 'The post opens with the text ready. Paste the picture into it.',
    open: 'Save the picture first, then add it to the post.',
  }[way];
  return (
    <Modal title="Your picture is ready" onClose={onClose}>
      <div className="picture">
        {picture ? (
          <img src={picture.url} width={1200} height={675} alt={text} />
        ) : (
          <p className="quiet">{failed ? 'The picture could not be drawn. You can still post the link.' : 'Drawing the picture.'}</p>
        )}
      </div>
      <div className="actions">
        <button type="button" className="primary" disabled={!picture && !failed} onClick={post}>
          {label}
        </button>
        {picture && (
          <a className="outline" href={picture.url} download="my-job.png">
            Save picture
          </a>
        )}
        <button type="button" className="outline" onClick={copyLink}>
          Copy link
        </button>
      </div>
      <p role="status">{note || hint}</p>
    </Modal>
  );
}
