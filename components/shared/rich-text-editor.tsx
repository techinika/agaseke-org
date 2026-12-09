'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import Youtube from '@tiptap/extension-youtube';
import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import { useEffect, useCallback, useState } from 'react';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link,
  Image as ImageIcon,
  Video,
  Minus,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: string;
}

type MediaPromptMode = 'link' | 'image' | 'video';

const PROMPT_COPY: Record<MediaPromptMode, { title: string; description: string; label: string; placeholder: string }> = {
  link: {
    title: 'Insert link',
    description: 'Add an external web or email link to the selected text.',
    label: 'Destination URL',
    placeholder: 'https://example.org',
  },
  image: {
    title: 'Embed image',
    description: 'Paste a direct image URL (HTTPS recommended).',
    label: 'Image URL',
    placeholder: 'https://example.org/photo.jpg',
  },
  video: {
    title: 'Embed YouTube video',
    description: 'Paste a YouTube watch or share link to embed in the editor.',
    label: 'YouTube URL',
    placeholder: 'https://www.youtube.com/watch?v=...',
  },
};

function isAllowedMediaUrl(raw: string, allowMailto: boolean): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const allowedProtocols = allowMailto ? ['http:', 'https:', 'mailto:'] : ['http:', 'https:'];
    if (!allowedProtocols.includes(parsed.protocol)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function ToolbarButton({
  onClick,
  isActive,
  children,
  title,
}: {
  onClick: () => void;
  isActive?: boolean;
  children: React.ReactNode;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`rounded-md p-1.5 transition-colors ${
        isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      }`}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Start writing...',
  minHeight = '200px',
}: RichTextEditorProps) {
  const [promptMode, setPromptMode] = useState<MediaPromptMode | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: false,
        underline: false,
      }),
      Underline,
      ImageExtension.configure({ inline: true }),
      Youtube.configure({
        controls: true,
        nocookie: true,
      }),
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: { class: 'text-primary underline underline-offset-2' },
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[200px] px-1',
        style: `min-height: ${minHeight}`,
      },
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value);
    }
  }, [editor, value]);

  const openPrompt = useCallback((mode: MediaPromptMode) => {
    setUrlInput('');
    setUrlError(null);
    setPromptMode(mode);
  }, []);

  const toggleLink = useCallback(() => {
    if (!editor) return;
    if (editor.isActive('link')) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    openPrompt('link');
  }, [editor, openPrompt]);

  const addImage = useCallback(() => {
    if (!editor) return;
    openPrompt('image');
  }, [editor, openPrompt]);

  const addVideo = useCallback(() => {
    if (!editor) return;
    openPrompt('video');
  }, [editor, openPrompt]);

  function handleApplyUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!editor || !promptMode) return;
    const safeUrl = isAllowedMediaUrl(urlInput, promptMode === 'link');
    if (!safeUrl) {
      setUrlError(
        promptMode === 'link'
          ? 'Enter a valid http://, https://, or mailto: URL.'
          : 'Enter a valid http:// or https:// URL.'
      );
      return;
    }
    if (promptMode === 'link') {
      editor.chain().focus().setLink({ href: safeUrl }).run();
    } else if (promptMode === 'image') {
      editor.chain().focus().setImage({ src: safeUrl }).run();
    } else if (promptMode === 'video') {
      editor.chain().focus().setYoutubeVideo({ src: safeUrl }).run();
    }
    setPromptMode(null);
  }

  if (!editor) return null;

  const activeCopy = promptMode ? PROMPT_COPY[promptMode] : null;

  return (
    <>
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-0.5 border-b bg-muted/30 px-2 py-1.5">
          <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} isActive={editor.isActive('bold')} title="Bold">
            <Bold className="size-4" />
          </ToolbarButton>
          <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} isActive={editor.isActive('italic')} title="Italic">
            <Italic className="size-4" />
          </ToolbarButton>
          <ToolbarButton onClick={() => editor.chain().focus().toggleUnderline().run()} isActive={editor.isActive('underline')} title="Underline">
            <UnderlineIcon className="size-4" />
          </ToolbarButton>

          <span className="mx-1 h-5 w-px bg-border" />

          <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} isActive={editor.isActive('heading', { level: 2 })} title="Heading 2">
            <Heading2 className="size-4" />
          </ToolbarButton>
          <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} isActive={editor.isActive('heading', { level: 3 })} title="Heading 3">
            <Heading3 className="size-4" />
          </ToolbarButton>

          <span className="mx-1 h-5 w-px bg-border" />

          <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} isActive={editor.isActive('bulletList')} title="Bullet list">
            <List className="size-4" />
          </ToolbarButton>
          <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} isActive={editor.isActive('orderedList')} title="Ordered list">
            <ListOrdered className="size-4" />
          </ToolbarButton>

          <span className="mx-1 h-5 w-px bg-border" />

          <ToolbarButton onClick={toggleLink} isActive={editor.isActive('link')} title="Link">
            <Link className="size-4" />
          </ToolbarButton>
          <ToolbarButton onClick={addImage} title="Image">
            <ImageIcon className="size-4" />
          </ToolbarButton>
          <ToolbarButton onClick={addVideo} title="Video embed">
            <Video className="size-4" />
          </ToolbarButton>

          <span className="mx-1 h-5 w-px bg-border" />

          <ToolbarButton onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Divider">
            <Minus className="size-4" />
          </ToolbarButton>
        </div>
        <div className="px-3 py-2">
          <EditorContent editor={editor} />
        </div>
      </div>

      <Dialog
        open={!!promptMode}
        onOpenChange={(open) => {
          if (!open) setPromptMode(null);
        }}
        onExitComplete={() => {
          if (!promptMode) {
            setUrlInput('');
            setUrlError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{activeCopy?.title ?? 'Insert URL'}</DialogTitle>
            <DialogDescription>{activeCopy?.description}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleApplyUrl} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rich-text-media-url">{activeCopy?.label ?? 'URL'}</Label>
              <Input
                id="rich-text-media-url"
                type="url"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                placeholder={activeCopy?.placeholder ?? 'https://'}
                autoFocus
              />
              {urlError && <p className="text-xs text-destructive">{urlError}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPromptMode(null)}>
                Cancel
              </Button>
              <Button type="submit">Insert</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
