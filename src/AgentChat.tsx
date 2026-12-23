import React, { useState, useEffect, useRef } from 'react';
import './AgentChat.css';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  type?: 'text' | 'thought' | 'action' | 'observation';
  timestamp: Date;
  image?: string;
}

interface AgentChatProps {
  messages: Message[];
  onMessagesChange: (updater: (prev: Message[]) => Message[]) => void;
}

// 从 .env 文件读取配置（Vite 环境变量）
const ARK_API_KEY = import.meta.env.VITE_ARK_API_KEY;
const ARK_MODEL_ID = import.meta.env.VITE_ARK_MODEL_ID;
const ARK_BASE_URL = import.meta.env.VITE_ARK_BASE_URL;

const DEEPSEEK_API_KEY = import.meta.env.VITE_DEEPSEEK_API_KEY;

const AgentChat: React.FC<AgentChatProps> = ({ messages, onMessagesChange }) => {
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [mode, setMode] = useState<'chat' | 'image'>('chat');
  const [showModeMenu, setShowModeMenu] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [fullScreenPreview, setFullScreenPreview] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);

  // 点击外部关闭菜单
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(event.target as Node)) {
        setShowModeMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }, [input]);

  const callDeepSeek = async (userText: string) => {
    if (!DEEPSEEK_API_KEY || DEEPSEEK_API_KEY.startsWith('sk-xxx')) {
      onMessagesChange(prev => [...prev, {
        id: 'err-no-key',
        role: 'assistant',
        content: '检测到未配置有效的 API Key。请在项目根目录的 .env 文件中配置 VITE_DEEPSEEK_API_KEY。',
        timestamp: new Date(),
      }]);
      return;
    }

    setIsTyping(true);

    const assistantMsgId = Math.random().toString(36).substring(7);
    let fullContent = '';

    try {
      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages: [
            {
              role: "system",
              content: `你是一个专业的 React AI Agent 助手。当前实时时间是：${new Date().toLocaleString()}，今天是${new Date().toLocaleDateString('zh-CN', {weekday: 'long'})}。请尽量以 Agent 的口吻回答，如果涉及复杂任务，请先说明你的思考过程。`
            },
            { role: "user", content: userText }
          ],
          stream: true
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || '请求失败');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) throw new Error('无法读取响应流');

      onMessagesChange(prev => [...prev, {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
      }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine || trimmedLine === 'data: [DONE]') continue;

          if (trimmedLine.startsWith('data: ')) {
            try {
              const json = JSON.parse(trimmedLine.substring(6));
              const delta = json.choices[0].delta.content || '';

              if (delta) {
                fullContent += delta;
                onMessagesChange(prev => prev.map(msg =>
                  msg.id === assistantMsgId ? { ...msg, content: fullContent } : msg
                ));
              }
            } catch (e) {
              console.error('解析流数据失败', e);
            }
          }
        }
      }

    } catch (error: any) {
      onMessagesChange(prev => [...prev, {
        id: 'err-' + Date.now(),
        role: 'assistant',
        content: `出错了: ${error.message}。请检查 API Key 是否正确或网络是否通畅。`,
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const callImageAPI = async (prompt: string) => {
    if (!ARK_API_KEY) {
      onMessagesChange(prev => [...prev, {
        id: 'err-img-key',
        role: 'assistant',
        content: '未配置火山方舟 API Key。',
        timestamp: new Date(),
      }]);
      return;
    }

    setIsTyping(true);

    try {
      const body: any = {
        model: ARK_MODEL_ID,
        prompt: prompt,
        response_format: 'url',
        size: '2K',
        output_format: 'png',
        background: 'transparent',
        stream: false,
        watermark: true
      };

      const response = await fetch(`${ARK_BASE_URL}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${ARK_API_KEY}`,
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error.message || JSON.stringify(data.error));
      }

      const imageUrl = data.data?.[0]?.url;
      if (!imageUrl) throw new Error('未返回图片 URL');

      onMessagesChange(prev => [...prev, {
        id: Math.random().toString(36).substring(7),
        role: 'assistant',
        content: '',
        image: imageUrl,
        timestamp: new Date(),
      }]);

      setImageFile(null);
      setImagePreview(null);
    } catch (error: any) {
      onMessagesChange(prev => [...prev, {
        id: 'err-' + Date.now(),
        role: 'assistant',
        content: `图片处理出错: ${error.message}`,
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const sendMessage = () => {
    if (!input.trim() || isTyping) return;

    const currentInput = input;
    setInput('');

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: currentInput,
      image: mode === 'image' ? (imagePreview || undefined) : undefined,
      timestamp: new Date(),
    };

    onMessagesChange(prev => [...prev, userMsg]);

    if (mode === 'image') {
      callImageAPI(currentInput);
    } else {
      callDeepSeek(currentInput);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getModeLabel = () => {
    switch (mode) {
      case 'chat': return '对话模式';
      case 'image': return '图片生成';
      default: return '对话模式';
    }
  };

  const handleModeSelect = (newMode: 'chat' | 'image') => {
    setMode(newMode);
    setShowModeMenu(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
    setMode('image');
    e.target.value = '';
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const getTitle = (): string => {
    const firstUser = messages.find((m) => m.role === 'user')
    if (!firstUser) return '新对话'
    const text = firstUser.content.trim()
    return text.length > 12 ? text.slice(0, 12) + '…' : text
  }

  return (
    <div className="agent-container">
      <div className="agent-header">
        <h3>{getTitle()}</h3>
      </div>

      <div className="messages-list" ref={scrollRef}>
        {messages.map((msg) => (
          <div key={msg.id} className={`message-item ${msg.role} ${msg.type || ''}`}>
            <div className="message-content">
              {msg.type === 'thought' && <span className="label">THOUGHT (DeepSeek-R1 Style)</span>}
              {msg.image && (
                <img
                  className="message-image previewable"
                  src={msg.image}
                  alt=""
                  onClick={() => setFullScreenPreview(msg.image || null)}
                />
              )}
              {msg.content && <div className="text">{msg.content}</div>}
            </div>
            <div className="time">{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        ))}
        {isTyping && (
          <div className="message-item assistant typing">
            <div className="typing-dots">
              <span></span><span></span><span></span>
            </div>
          </div>
        )}
      </div>

      <form className="input-area" onSubmit={handleSubmit}>
        <div className="input-wrapper">
          {imagePreview && (
            <div className="image-preview">
              <img src={imagePreview} alt="预览" />
              <button type="button" className="remove-image" onClick={removeImage} aria-label="移除图片">×</button>
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={mode === 'chat' ? '向 DeepSeek 发送指令...' : (imageFile ? '描述你想要的编辑效果...' : '描述你想生成的图片...')}
            disabled={isTyping}
            rows={1}
          />

          <div className="input-actions">
            <div className="input-actions-left">
              <div className="mode-selector-container" ref={modeMenuRef}>
                <button
                  type="button"
                  className="mode-select-btn"
                  onClick={() => setShowModeMenu(!showModeMenu)}
                >
                  <span className="mode-icon">{mode === 'chat' ? '💬' : '🎨'}</span>
                  <span className="mode-text">{getModeLabel()}</span>
                  <span className="arrow-down">▾</span>
                </button>
                
                {showModeMenu && (
                  <div className="mode-dropdown-menu">
                    <div className="menu-header">选择模式</div>
                    <div 
                      className={`menu-item ${mode === 'chat' ? 'selected' : ''}`}
                      onClick={() => handleModeSelect('chat')}
                    >
                      <span className="item-icon">💬</span>
                      <span className="item-text">对话模式</span>
                      {mode === 'chat' && <span className="check-mark">✓</span>}
                    </div>
                    <div 
                      className={`menu-item ${mode === 'image' ? 'selected' : ''}`}
                      onClick={() => handleModeSelect('image')}
                    >
                      <span className="item-icon">🎨</span>
                      <span className="item-text">图片生成</span>
                      {mode === 'image' && <span className="check-mark">✓</span>}
                    </div>
                  </div>
                )}
              </div>
              <button type="button" className="upload-btn" onClick={() => fileInputRef.current?.click()}>
                上传图片
              </button>
            </div>
            <button type="submit" className="send-btn" disabled={isTyping || !input.trim()}>
              发送
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            style={{ display: 'none' }}
          />
        </div>
      </form>

      {fullScreenPreview && (
        <div className="fullscreen-modal" onClick={() => setFullScreenPreview(null)}>
          <div className="modal-content">
            <img src={fullScreenPreview} alt="全屏预览" />
            <button className="close-modal">×</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgentChat;
