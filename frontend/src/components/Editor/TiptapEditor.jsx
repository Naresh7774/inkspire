import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import CharacterCount from '@tiptap/extension-character-count';
import {
  Bold,
  Code,
  FileCode2,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import { uploadApi } from '../../api/services';
import { useToast } from '../../context/ToastContext';

export function TiptapEditor({ contentHtml, onChange, onStatsChange }) {
  const { showToast } = useToast();
  const fileInputRef = useRef(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      }),
      Image.configure({
        HTMLAttributes: { class: 'rounded-lg mx-auto my-6 max-h-[540px] object-contain' },
      }),
      Placeholder.configure({
        placeholder: 'Tell your story… Highlight text to format, or use the toolbar above.',
      }),
      CharacterCount,
    ],
    content: contentHtml || '',
    editorProps: {
      attributes: {
        class: 'vellum-prose min-h-[420px] focus:outline-none',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const json = ed.getJSON();
      const words = ed.storage.characterCount.words();
      onChange?.(html, json);
      onStatsChange?.({ words, readingTime: Math.max(1, Math.ceil(words / 225)) });
    },
  });

  useEffect(() => {
    if (editor && contentHtml !== undefined && editor.getHTML() !== contentHtml) {
      // Only sync external resets (e.g., loading an existing draft or restoring a version)
      if (!editor.isFocused) {
        editor.commands.setContent(contentHtml || '', false);
        const words = editor.storage.characterCount.words();
        onStatsChange?.({ words, readingTime: Math.max(1, Math.ceil(words / 225)) });
      }
    }
  }, [contentHtml, editor]);

  if (!editor) return null;

  const handleImageFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const uploaded = await uploadApi.image(file, 'vellum/articles');
      editor.chain().focus().setImage({ src: uploaded.url, alt: file.name }).run();
      showToast('Image inserted into story', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Failed to upload image', 'error');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const applyLink = (e) => {
    e.preventDefault();
    if (!linkUrl.trim()) {
      editor.chain().focus().unsetLink().run();
    } else {
      const normalized = /^https?:\/\//i.test(linkUrl.trim()) ? linkUrl.trim() : `https://${linkUrl.trim()}`;
      editor.chain().focus().setLink({ href: normalized }).run();
    }
    setLinkUrl('');
    setLinkModalOpen(false);
  };

  const ToolBtn = ({ active, onClick, title, children, disabled = false }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`p-2 rounded-lg transition-colors ${
        active
          ? 'bg-[#1A1816] text-[#FAF8F5]'
          : 'text-[#5C5752] hover:text-[#1A1816] hover:bg-[#F2EDE6]'
      } disabled:opacity-40`}
    >
      {children}
    </button>
  );

  return (
    <div className="space-y-4">
      {/* Sticky Minimal Editorial Toolbar */}
      <div className="sticky top-16 z-20 bg-[#FAF8F5]/95 backdrop-blur-sm border border-[#E6DFD5] rounded-xl px-2.5 py-1.5 flex flex-wrap items-center gap-0.5 shadow-sm">
        <ToolBtn onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} title="Undo">
          <Undo2 className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} title="Redo">
          <Redo2 className="w-4 h-4" />
        </ToolBtn>

        <span className="w-px h-5 bg-[#E6DFD5] mx-1.5" />

        <ToolBtn
          active={editor.isActive('heading', { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="Heading 2"
        >
          <Heading2 className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn
          active={editor.isActive('heading', { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          title="Heading 3"
        >
          <Heading3 className="w-4 h-4" />
        </ToolBtn>

        <span className="w-px h-5 bg-[#E6DFD5] mx-1.5" />

        <ToolBtn active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold">
          <Bold className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic">
          <Italic className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} title="Underline">
          <UnderlineIcon className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} title="Strikethrough">
          <Strikethrough className="w-4 h-4" />
        </ToolBtn>

        <span className="w-px h-5 bg-[#E6DFD5] mx-1.5" />

        <ToolBtn active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Bullet List">
          <List className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Numbered List">
          <ListOrdered className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Blockquote">
          <Quote className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()} title="Inline Code">
          <Code className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} title="Code Block">
          <FileCode2 className="w-4 h-4" />
        </ToolBtn>

        <span className="w-px h-5 bg-[#E6DFD5] mx-1.5" />

        <ToolBtn
          active={editor.isActive('link')}
          onClick={() => {
            setLinkUrl(editor.getAttributes('link').href || '');
            setLinkModalOpen((v) => !v);
          }}
          title="Insert Link"
        >
          <Link2 className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadingImg}
          title="Insert Image"
        >
          <ImagePlus className="w-4 h-4" />
        </ToolBtn>
        <ToolBtn onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Section Divider">
          <Minus className="w-4 h-4" />
        </ToolBtn>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleImageFile}
          className="hidden"
        />
      </div>

      {linkModalOpen && (
        <form onSubmit={applyLink} className="flex items-center gap-2 bg-[#FFFFFF] border border-[#E6DFD5] rounded-xl p-2.5 shadow-sm">
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.com (leave empty to remove link)"
            className="flex-1 text-sm px-3 py-1.5 rounded-lg border border-[#E6DFD5] outline-none focus:border-[#B84A2F]"
            autoFocus
          />
          <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-[#1A1816] text-[#FAF8F5] text-xs font-medium">
            Apply
          </button>
          <button
            type="button"
            onClick={() => setLinkModalOpen(false)}
            className="px-3 py-1.5 rounded-lg text-xs text-[#5C5752] hover:bg-[#F2EDE6]"
          >
            Cancel
          </button>
        </form>
      )}

      <div className="pt-2">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
