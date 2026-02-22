import { useState, useRef, useEffect } from 'react';
import { marked } from 'marked';
import { OpenRouter } from '@openrouter/sdk';

const openRouter = new OpenRouter({
  apiKey: import.meta.env.VITE_OPENROUTER_API_KEY || 'sk-or-v1-YOUR_API_KEY_HERE',
});

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  image?: string;
  generatedImages?: string[];
}

const MODELS = {
  CHAT: 'openai/gpt-4o',
  IMAGE_GEN: 'sourceful/riverflow-v2-pro',
};

const Chatbot = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [selectedModel, setSelectedModel] = useState<string>(MODELS.CHAT);
  const [isLoading, setIsLoading] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent]);

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
              setSelectedImage(event.target?.result as string);
            };
            reader.readAsDataURL(file);
          }
          e.preventDefault();
          break;
        }
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, []);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setSelectedImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
      // Reset input to allow selecting the same file again
      e.target.value = '';
    }
  };

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const audioUrl = URL.createObjectURL(audioBlob);
        console.log('Audio recorded:', audioUrl);
        setInput(prev => prev || 'Voice message sent');
        // Audio feature placeholder - full integration would require transcription service
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Microphone access denied:', error);
      setInput('Microphone access denied');
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
    }
  };

  const handleAbortStream = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !selectedImage) || isStreaming) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim() || (selectedImage ? 'Image shared' : ''),
      image: selectedImage || undefined,
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setSelectedImage(null);
    setIsStreaming(true);
    setIsLoading(true);
    setStreamingContent('');

    abortControllerRef.current = new AbortController();

    try {
      const isImageGenModel = selectedModel === MODELS.IMAGE_GEN;

      if (isImageGenModel) {
        // Handle image generation
        try {
          const result = await openRouter.chat.send({
            chatGenerationParams: {
              model: selectedModel,
              messages: [
                {
                  role: 'user',
                  content: input.trim() || 'Generate a beautiful image',
                },
              ],
            } as any,
          });

          // Extract image URLs from response
          const message = (result.choices?.[0]?.message as any);
          let imageUrls: string[] = [];

          // Try different response formats
          if (message?.images?.length > 0) {
            imageUrls = message.images
              .map((img: any) => {
                // Handle different image object formats
                if (typeof img === 'string') return img;
                if (img?.imageUrl?.url) return img.imageUrl.url;
                if (img?.image_url?.url) return img.image_url.url;
                if (img?.url) return img.url;
                if (img?.data) return `data:image/png;base64,${img.data}`;
                return null;
              })
              .filter((url: any): url is string => typeof url === 'string' && url.length > 0);
          } else if (message?.content && Array.isArray(message.content)) {
            imageUrls = message.content
              .filter((c: any) => c.type === 'image_url')
              .map((c: any) => {
                if (typeof c.image_url === 'string') return c.image_url;
                return c.image_url?.url || '';
              })
              .filter((url: string) => url.length > 0);
          } else if (typeof message?.content === 'string' && (message.content.startsWith('http') || message.content.startsWith('data:'))) {
            imageUrls = [message.content];
          }

          if (!imageUrls.length) {
            console.error('No images generated. Response:', message);
            throw new Error('No images were generated. Please check your prompt or API limits.');
          }

          const assistantMessage: Message = {
            id: Date.now().toString(),
            role: 'assistant',
            content: `Generated ${imageUrls.length} image(s)`,
            generatedImages: imageUrls,
          };

          setMessages(prev => [...prev, assistantMessage]);
        } catch (apiError: any) {
          console.error('Image generation API error:', apiError);
          throw apiError;
        }
      } else {
        // Handle chat with streaming
        const conversationMessages = [...messages, userMessage];

        // Format messages with image support for OpenAI/OpenRouter API
        const apiMessages: any[] = conversationMessages.map(m => {
          if (m.image) {
            // Message with image - use content array format
            return {
              role: m.role,
              content: [
                {
                  type: 'text',
                  text: m.content || 'What is this?',
                },
                {
                  type: 'image_url',
                  imageUrl: {
                    url: m.image,
                  },
                },
              ],
            };
          }
          // Regular text-only message
          return {
            role: m.role,
            content: m.content,
          };
        });

        const stream = await openRouter.chat.send({
          chatGenerationParams: {
            model: selectedModel,
            messages: apiMessages as any,
            stream: true,
          }
        });

        let fullResponse = '';

        try {
          for await (const chunk of stream) {
            if (abortControllerRef.current?.signal.aborted) {
              break;
            }

            const content = chunk.choices?.[0]?.delta?.content;
            if (content) {
              fullResponse += content;
              setStreamingContent(fullResponse);
            }

            if (chunk.usage) {
              console.log('Usage:', chunk.usage);
            }
          }
        } catch (error: any) {
          if (error?.name === 'AbortError') {
            setMessages(prev => [...prev, {
              id: Date.now().toString(),
              role: 'assistant',
              content: fullResponse || 'Stream was stopped.',
            }]);
            return;
          }
          throw error;
        }

        const assistantMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: fullResponse,
        };

        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (error: any) {
      console.error('Error:', error);
      const errorMessage = error?.message || 
                          error?.error?.message || 
                          'Sorry, I encountered an error. Please try again.';
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Error: ${errorMessage}`,
      }]);
    } finally {
      setIsStreaming(false);
      setIsLoading(false);
      setStreamingContent('');
      abortControllerRef.current = null;
    }
  };

  return (
    <div className="chatbot-container">
      <div className="chat-header">
        <h1>OpenRouter Chat<span className="header-dot">.</span></h1>
        <select 
          value={selectedModel} 
          onChange={(e) => setSelectedModel(e.target.value)}
          disabled={isStreaming}
          className="model-selector"
        >
          <option value={MODELS.CHAT}>GPT-4o (Chat)</option>
          <option value={MODELS.IMAGE_GEN}>RiverFlow (Image Gen)</option>
        </select>
      </div>

      <div className="messages">
        {messages.map(message => (
          <MessageBubble 
            key={message.id} 
            message={message}
            onImageZoom={setZoomedImage}
          />
        ))}

        {isLoading && selectedModel === MODELS.IMAGE_GEN && (
          <div className="message assistant">
            <div className="message-content">
              <div className="skeleton-text">Generating image...</div>
              <div className="skeleton-images-container">
                <div className="skeleton-image"></div>
              </div>
            </div>
          </div>
        )}

        {isStreaming && streamingContent && (
          <div className="message assistant streaming-message">
            <div className="message-content">
              <div dangerouslySetInnerHTML={{ __html: marked(streamingContent || '') }} />
              <span className="typing-cursor">|</span>
            </div>
          </div>
        )}

        {isLoading && selectedModel === MODELS.CHAT && !streamingContent && (
          <div className="message assistant">
            <div className="message-content">
              <div className="skeleton-text"></div>
              <div className="skeleton-text" style={{ width: '80%', marginTop: '8px' }}></div>
              <div className="skeleton-text" style={{ width: '60%', marginTop: '8px' }}></div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {selectedImage && (
        <div className="image-preview-container">
          <img src={selectedImage} alt="Selected" className="image-preview" />
          <button
            type="button"
            onClick={() => setSelectedImage(null)}
            className="remove-image-btn"
          >
            ✕
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="input-form">
        <input
          type="file"
          accept="image/*"
          onChange={handleImageSelect}
          ref={fileInputRef}
          style={{ display: 'none' }}
        />
        
        <div className="input-actions">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isStreaming}
            className="icon-button image-button"
            title="Upload image"
          >
            🖼️
          </button>

          <button
            type="button"
            onClick={isRecording ? handleStopRecording : handleStartRecording}
            disabled={isStreaming}
            className={`icon-button voice-button ${isRecording ? 'recording' : ''}`}
            title={isRecording ? 'Stop recording' : 'Record voice'}
          >
            {isRecording ? `⏹️ ${recordingTime}s` : '🎤'}
          </button>
        </div>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message..."
          disabled={isStreaming || isRecording}
          className="message-input"
          autoFocus
        />

        {isStreaming ? (
          <button
            type="button"
            onClick={handleAbortStream}
            className="send-button abort-button"
            title="Stop generation"
          >
            ⏹️
          </button>
        ) : (
          <button 
            type="submit" 
            disabled={(isStreaming || !input.trim()) && !selectedImage}
            className="send-button"
          >
            {isStreaming ? '⏳' : '➤'}
          </button>
        )}
      </form>

      {zoomedImage && (
        <ImageModal 
          imageUrl={zoomedImage} 
          onClose={() => setZoomedImage(null)}
        />
      )}
    </div>
  );
};

const MessageBubble = ({ message, onImageZoom }: { message: Message; onImageZoom: (url: string) => void }) => {
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const handleImageError = (url: string) => {
    console.error('Image failed to load:', url);
    setFailedImages(prev => new Set(prev).add(url));
  };

  return (
    <div className={`message ${message.role}`}>
      {message.image && (
        <img 
          src={message.image} 
          alt="Shared" 
          className="message-image"
          onClick={() => onImageZoom(message.image!)}
          onError={() => handleImageError(message.image!)}
        />
      )}
      <div className="message-content">
        <div dangerouslySetInnerHTML={{ __html: marked(message.content || '') }} />
      </div>
      {message.generatedImages && message.generatedImages.length > 0 && (
        <div className="generated-images-container">
          {message.generatedImages.map((imgUrl, idx) => (
            <div key={idx} className="generated-image-wrapper">
              {failedImages.has(imgUrl) ? (
                <div className="image-error">
                  <div>❌ Image failed to load</div>
                </div>
              ) : (
                <img 
                  src={imgUrl} 
                  alt={`Generated ${idx + 1}`} 
                  className="generated-image"
                  onClick={() => onImageZoom(imgUrl)}
                  onError={() => handleImageError(imgUrl)}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ImageModal = ({ imageUrl, onClose }: { imageUrl: string; onClose: () => void }) => {
  const [copyStatus, setCopyStatus] = useState(false);

  const handleCopyToClipboard = async () => {
    try {
      let blob: Blob;
      
      if (imageUrl.startsWith('data:')) {
        // Handle base64 data URL
        const arr = imageUrl.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bstr = atob(arr[1] || '');
        const n = bstr.length;
        const u8arr = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          u8arr[i] = bstr.charCodeAt(i);
        }
        blob = new Blob([u8arr], { type: mime });
      } else {
        // Handle regular URL
        const response = await fetch(imageUrl);
        blob = await response.blob();
      }
      
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob })
      ]);
      setCopyStatus(true);
      setTimeout(() => setCopyStatus(false), 2000);
    } catch (error) {
      console.error('Failed to copy image:', error);
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `image-${Date.now()}.png`;
    link.click();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button 
          className="modal-close-btn"
          onClick={onClose}
          title="Close"
        >
          ✕
        </button>
        
        <img 
          src={imageUrl} 
          alt="Zoomed" 
          className="modal-image"
        />

        <div className="modal-actions">
          <button 
            className="modal-btn copy-btn"
            onClick={handleCopyToClipboard}
            title="Copy to clipboard"
          >
            {copyStatus ? '✓ Copied!' : '📋 Copy'}
          </button>
          <button 
            className="modal-btn download-btn"
            onClick={handleDownload}
            title="Download image"
          >
            ⬇️ Download
          </button>
        </div>
      </div>
    </div>
  );
};

export default Chatbot;
