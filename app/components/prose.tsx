import RichTextRenderer from '@/app/rich-text-renderer';
import styles from './prose.module.css';

/** A text the owner wrote in one of the editors. */
export default function Prose({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`${styles.prose} ${className}`}>
      <RichTextRenderer value={text} fallback={text} />
    </div>
  );
}
