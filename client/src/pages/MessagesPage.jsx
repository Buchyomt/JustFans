import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  MessageSquare, 
  Send, 
  DollarSign, 
  Lock, 
  CheckCircle2, 
  Sparkles,
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  KeyRound,
  Check,
  Plus,
  Search,
  Users
} from 'lucide-react';

export default function MessagesPage() {
  const [searchParams] = useSearchParams();
  const creatorParam = searchParams.get('creator');
  const inquiryParam = searchParams.get('inquiry');
  const tierParam = searchParams.get('tier');

  const { currentUser, authFetch, updateBalance } = useAuth();
  const [threads, setThreads] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [inputText, setInputText] = useState(
    inquiryParam === 'subscribe' 
      ? `Hi! I'd like to subscribe to your VIP channel. What payment method should I use to send the money?`
      : ''
  );
  const [tipAmount, setTipAmount] = useState('');
  const [showTipBox, setShowTipBox] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [granting, setGranting] = useState(false);
  const [grantSuccess, setGrantSuccess] = useState('');
  
  // Multi-creator chat modal states
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [creatorsList, setCreatorsList] = useState([]);
  const [creatorSearch, setCreatorSearch] = useState('');
  const [startingChat, setStartingChat] = useState(false);

  const messagesContainerRef = useRef(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  };

  const fetchThreads = async () => {
    try {
      setLoading(true);
      const url = creatorParam 
        ? `/api/messages?creator=${encodeURIComponent(creatorParam)}` 
        : '/api/messages';
      const res = await authFetch(url);
      const data = await res.json();
      if (data.success && data.threads) {
        let sorted = [...data.threads];
        if (currentUser?.role === 'creator') {
          sorted.sort((a, b) => {
            const aHasTip = a.messages?.some(m => m.tip > 0) ? 1 : 0;
            const bHasTip = b.messages?.some(m => m.tip > 0) ? 1 : 0;
            if (bHasTip !== aHasTip) return bHasTip - aHasTip;
            return new Date(b.lastTimestamp || 0) - new Date(a.lastTimestamp || 0);
          });
        }

        // Determine target thread
        let target = null;
        if (creatorParam) {
          target = sorted.find(t => 
            t.creatorId === creatorParam || 
            t.partner?.id === creatorParam || 
            t.partner?.username === creatorParam
          );

          // If creator requested via query param is not yet in threads, automatically start it
          if (!target) {
            try {
              const startRes = await authFetch('/api/messages/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ partnerId: creatorParam })
              });
              const startData = await startRes.json();
              if (startData.success && startData.thread) {
                target = startData.thread;
                sorted.unshift(target);
              }
            } catch (startErr) {
              console.warn('Auto start thread notice:', startErr);
            }
          }
        }

        setThreads(sorted);
        setActiveThread(target || sorted[0] || null);
      }
    } catch (err) {
      console.error('Failed to load messages:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableCreators = async () => {
    try {
      const res = await fetch('/api/creators');
      const data = await res.json();
      if (data.success && data.creators) {
        setCreatorsList(data.creators.filter(c => c.id !== currentUser?.id));
      }
    } catch (err) {
      console.error('Failed to load creators directory:', err);
    }
  };

  const handleStartChatWithCreator = async (creatorId) => {
    try {
      setStartingChat(true);
      const res = await authFetch('/api/messages/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partnerId: creatorId })
      });
      const data = await res.json();
      if (data.success && data.thread) {
        setThreads(prev => {
          const exists = prev.some(t => t.id === data.thread.id);
          if (exists) return prev.map(t => t.id === data.thread.id ? data.thread : t);
          return [data.thread, ...prev];
        });
        setActiveThread(data.thread);
        setShowNewChatModal(false);
        setCreatorSearch('');
      }
    } catch (err) {
      console.error('Failed to start chat with creator:', err);
    } finally {
      setStartingChat(false);
    }
  };

  useEffect(() => {
    fetchThreads();
    fetchAvailableCreators();
  }, [currentUser, creatorParam]);

  useEffect(() => {
    scrollToBottom();
  }, [activeThread?.messages]);

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if (!inputText.trim() && !tipAmount) return;

    const messageText = inputText.trim();
    const currentTip = tipAmount ? parseFloat(tipAmount) : 0;
    setSending(true);

    try {
      const targetId = activeThread ? (activeThread.id || activeThread.creatorId) : (creatorParam || 'creator-1');
      const res = await authFetch(`/api/messages/${targetId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: messageText,
          tip: currentTip
        })
      });
      const data = await res.json();
      if (data.success) {
        const newMsgs = [...(activeThread?.messages || [])];
        if (data.message) newMsgs.push(data.message);
        if (data.autoReply) newMsgs.push(data.autoReply);

        const updatedThread = {
          ...activeThread,
          id: data.threadId || activeThread?.id || `thread-${Date.now()}`,
          messages: newMsgs,
          lastMessage: (data.autoReply || data.message)?.text,
          lastTimestamp: new Date().toISOString()
        };

        setActiveThread(updatedThread);
        setThreads(prev => {
          const exists = prev.some(t => t.id === updatedThread.id || t.creatorId === updatedThread.creatorId);
          if (exists) {
            return prev.map(t => (t.id === updatedThread.id || t.creatorId === updatedThread.creatorId) ? updatedThread : t);
          }
          return [updatedThread, ...prev];
        });

        if (data.newBalance !== undefined) {
          updateBalance(data.newBalance);
        }
        setInputText('');
        setTipAmount('');
        setShowTipBox(false);
      } else {
        alert(data.message || 'Error sending message');
      }
    } catch (err) {
      console.error('Send message failed:', err);
    } finally {
      setSending(false);
    }
  };

  const handleGrantVIPAccess = async () => {
    if (!activeThread?.partner?.id) return;
    setGranting(true);
    setGrantSuccess('');
    try {
      const res = await authFetch('/api/subscriptions/grant-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fanId: activeThread.partner.id,
          creatorId: currentUser?.id || 'creator-1',
          tierName: 'Standard Fan'
        })
      });
      const data = await res.json();
      if (data.success) {
        setGrantSuccess(`VIP Access granted to @${activeThread.partner.username}!`);
        // Send a confirmation message in the chat
        await authFetch(`/api/messages/${activeThread.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: `🎉 VIP Access Activated! I've confirmed your payment and activated your full VIP vault access. Enjoy all 4K tapes babe! 💋`
          })
        });
        fetchThreads();
      } else {
        alert(data.message || 'Failed to grant access');
      }
    } catch (err) {
      console.error(err);
      alert('Error granting VIP access.');
    } finally {
      setGranting(false);
    }
  };

  const handleUnlockPPV = async (messageId) => {
    if (!activeThread) return;
    try {
      const res = await authFetch(`/api/messages/${activeThread.id}/unlock-ppv`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId })
      });
      const data = await res.json();
      if (data.success) {
        const updatedMsgs = activeThread.messages.map(m => 
          m.id === messageId ? { ...m, unlocked: true } : m
        );
        setActiveThread({ ...activeThread, messages: updatedMsgs });
        updateBalance(data.newBalance);
      } else {
        alert(data.message || 'Unlock failed');
      }
    } catch (err) {
      console.error('PPV unlock error:', err);
    }
  };

  const isCreatorSelf = currentUser?.role === 'creator' || currentUser?.id === 'creator-1';
  const partnerFirstName = activeThread?.partner?.name?.split(' ')[0] || 'creator';

  return (
    <div className="flex-1 min-h-0 max-w-7xl mx-auto w-full p-0 sm:p-4 lg:p-6 flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 bg-[#131722] sm:border border-[#1f2638] sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col md:flex-row">
        
        {/* Left Threads Column (Hidden on mobile if viewing active thread) */}
        <div className={`w-full md:w-80 flex-1 md:flex-none min-h-0 md:border-r border-[#1f2638] flex flex-col bg-[#0e121b]/40 overflow-hidden ${activeThread ? 'hidden md:flex' : 'flex'}`}>
          <div className="p-4 border-b border-[#1f2638] flex items-center justify-between">
            <h2 className="font-extrabold text-base text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00aff0]" />
              <span>Direct Messages</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowNewChatModal(true)}
              className="px-2.5 py-1 bg-[#00aff0] hover:bg-[#0094cc] text-black text-xs font-black rounded-xl flex items-center gap-1 shadow-sm transition cursor-pointer"
              title="Message any creator on JustFans"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>New Chat</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {threads.length === 0 ? (
              <div className="text-center py-8 px-4">
                <p className="text-xs text-gray-500 mb-3">No conversations started yet.</p>
                <button
                  onClick={() => {
                    fetchThreads();
                  }}
                  className="px-3 py-1.5 bg-[#00aff0] text-black text-xs font-bold rounded-xl"
                >
                  Chat with Nicole Shayla
                </button>
              </div>
            ) : (
              threads.map((t) => {
                const hasTip = t.messages?.some(m => m.tip > 0);
                const tipSum = t.messages?.reduce((s, m) => s + (Number(m.tip) || 0), 0) || 0;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveThread(t)}
                    className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition cursor-pointer relative ${
                      activeThread?.id === t.id 
                        ? 'bg-[#1e273b] border border-[#00aff0]/40 shadow-sm' 
                        : 'hover:bg-[#161c2b] border border-transparent'
                    }`}
                  >
                    <img
                      src={t.partner?.avatar || (t.partner?.id === 'creator-1' ? '/FhNtifmVQAEZDgwy.jpg' : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100')}
                      alt={t.partner?.name || "User"}
                      className="w-12 h-12 rounded-2xl object-cover border-2 border-purple-500/50 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <p className="text-xs font-bold text-white truncate flex items-center gap-1">
                          {t.partner?.name}
                          {t.partner?.verified && <CheckCircle2 className="w-3 h-3 text-[#00aff0] flex-shrink-0" />}
                        </p>
                        <span className="text-[10px] text-gray-500">
                          {t.lastTimestamp ? new Date(t.lastTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {hasTip && (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 flex-shrink-0">
                            🔥 Tipped ${tipSum}
                          </span>
                        )}
                        <p className="text-[11px] text-gray-400 truncate">
                          {t.lastMessage}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Active Chat Pane */}
        {activeThread ? (
          <div className="flex-1 min-h-0 flex flex-col bg-[#131722] min-w-0 overflow-hidden">
            
            {/* Chat Header */}
            <div className="flex-shrink-0 p-3 sm:p-4 border-b border-[#1f2638] flex items-center justify-between bg-[#111520] gap-2">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveThread(null)}
                  className="md:hidden p-2 -ml-1 text-gray-300 hover:text-white rounded-xl bg-[#1a2133] hover:bg-[#232c44] border border-[#2a344d] flex-shrink-0 cursor-pointer"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <img
                  src={activeThread.partner?.avatar || (activeThread.partner?.id === 'creator-1' ? '/FhNtifmVQAEZDgwy.jpg' : '/FhNtifmVQAEZDgwy.jpg')}
                  alt={activeThread.partner?.name}
                  className="w-10 h-10 rounded-2xl object-cover border-2 border-[#00aff0] flex-shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-extrabold text-sm text-white flex items-center gap-1.5 truncate">
                    <span>{activeThread.partner?.name}</span>
                    {activeThread.partner?.verified && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#00aff0] flex-shrink-0" />
                    )}
                  </h3>
                  <p className="text-[11px] text-gray-400 truncate">
                    @{activeThread.partner?.username} · {activeThread.partner?.role === 'creator' ? 'VIP Creator' : 'Fan Member'}
                  </p>
                </div>
              </div>

              {/* Action Buttons in Header */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Nicole Creator Control: Grant VIP access to this fan */}
                {isCreatorSelf && activeThread.partner?.role === 'fan' && (
                  <button
                    onClick={handleGrantVIPAccess}
                    disabled={granting}
                    className="px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:opacity-90 text-black font-black text-xs rounded-xl shadow-md transition flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 fill-black" />
                    <span>{granting ? "Granting..." : "✨ Grant VIP Access"}</span>
                  </button>
                )}

                <button
                  onClick={() => setShowTipBox(!showTipBox)}
                  className="px-3 py-1.5 bg-amber-400/10 hover:bg-amber-400/20 text-amber-400 font-bold text-xs rounded-xl border border-amber-400/30 flex items-center gap-1 transition cursor-pointer"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tip Creator</span>
                </button>
              </div>
            </div>

            {/* VIP Status Announcement Banner */}
            {grantSuccess && (
              <div className="flex-shrink-0 px-4 py-2 bg-emerald-950/60 border-b border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>{grantSuccess}</span>
              </div>
            )}

            {/* Payment Info Quick Bar for Fans */}
            {!isCreatorSelf && (activeThread.partner?.role === 'creator' || activeThread.partner?.id === 'creator-1' || activeThread.creatorId === 'creator-1') && (
              <div className="flex-shrink-0 px-3 sm:px-4 py-2 bg-[#0e121b] border-b border-[#1f2638] flex items-center justify-between text-xs text-gray-300 gap-2 overflow-x-auto scrollbar-none">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                  <CreditCard className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
                  <span className="font-semibold text-white">Accepted:</span>
                  <span className="text-[11px] text-gray-400">CashApp · Gift Cards · Crypto (USDT/BTC)</span>
                </div>
                <span className="text-[10px] font-bold text-cyan-300 bg-cyan-950/70 border border-cyan-800/40 px-2 py-0.5 rounded-full flex-shrink-0">
                  $60 Short · $100 Long · $90/mo
                </span>
              </div>
            )}

            {/* Message History Timeline */}
            <div ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 space-y-3 sm:space-y-4">
              {activeThread.messages?.map((msg) => {
                const isMe = msg.senderId === currentUser?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className="max-w-[88%] sm:max-w-md">
                      
                      {/* Attached Tip Banner if tipped */}
                      {msg.tip > 0 && (
                        <div className="mb-1 text-[11px] font-bold text-amber-300 bg-amber-950/60 border border-amber-600/40 px-3 py-1 rounded-xl flex items-center gap-1.5 shadow-sm">
                          <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                          <span>Attached a ${msg.tip.toFixed(2)} creator tip!</span>
                        </div>
                      )}

                      {/* Locked PPV Media Bubble */}
                      {msg.isLockedPPV ? (
                        <div className="bg-[#1b2233] border border-[#2e3a54] rounded-2xl p-4 shadow-xl">
                          <div className="relative aspect-video rounded-xl overflow-hidden mb-3 bg-black flex items-center justify-center">
                            {msg.unlocked ? (
                              <img
                                src={msg.attachmentUrl}
                                alt="Unlocked media"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <>
                                <img
                                  src={msg.attachmentUrl}
                                  alt="Locked PPV preview"
                                  className="w-full h-full object-cover filter blur-lg opacity-40 scale-105"
                                />
                                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center p-3 text-center">
                                  <div className="w-10 h-10 rounded-full bg-cyan-500/20 flex items-center justify-center mb-2">
                                    <Lock className="w-5 h-5 text-[#00aff0]" />
                                  </div>
                                  <p className="text-xs font-bold text-white mb-2">Locked Pay-Per-View Message</p>
                                  <button
                                    onClick={() => handleUnlockPPV(msg.id)}
                                    className="px-4 py-1.5 bg-[#00aff0] hover:bg-[#0094cc] text-black font-extrabold text-xs rounded-full shadow-md transition"
                                  >
                                    Unlock for ${msg.price.toFixed(2)}
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                          <p className="text-xs text-gray-200">{msg.text}</p>
                        </div>
                      ) : (
                        /* Standard Text Message */
                        <div
                          className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-md whitespace-pre-wrap ${
                            isMe 
                              ? 'bg-gradient-to-r from-[#00aff0] to-[#0094cc] text-black font-medium rounded-tr-none' 
                              : 'bg-[#1b2233] text-gray-100 border border-[#2b364e] rounded-tl-none'
                          } ${msg.tip > 0 ? 'border-2 border-amber-400 shadow-xl shadow-amber-500/20' : ''}`}
                        >
                          <p>{msg.text}</p>
                        </div>
                      )}

                      <span className={`text-[10px] text-gray-500 mt-1 block ${isMe ? 'text-right' : 'text-left'}`}>
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompt Pill Shortcuts for Fans */}
            {!isCreatorSelf && (
              <div className="flex-shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-[#0e121b]/80 border-t border-[#1f2638] flex items-center gap-2 overflow-x-auto scrollbar-none">
                <span className="text-[10px] font-bold text-gray-500 uppercase flex-shrink-0">Quick Ask:</span>
                <button
                  type="button"
                  onClick={() => setInputText(`Hi ${partnerFirstName}! What is your payment method for VIP subscription or videos?`)}
                  className="px-2.5 py-1 bg-[#1a2133] hover:bg-[#252f47] text-gray-300 text-[11px] font-semibold rounded-full border border-[#2c3750] whitespace-nowrap transition cursor-pointer"
                >
                  💳 Ask Payment Method
                </button>
                <button
                  type="button"
                  onClick={() => setInputText(`Hey ${partnerFirstName}! I sent payment via CashApp. My CashTag is: `)}
                  className="px-2.5 py-1 bg-[#1a2133] hover:bg-[#252f47] text-emerald-300 text-[11px] font-semibold rounded-full border border-emerald-800/40 whitespace-nowrap transition cursor-pointer"
                >
                  💸 Sent via CashApp
                </button>
                <button
                  type="button"
                  onClick={() => setInputText(`Hey ${partnerFirstName}! I got a Gift Card (Apple/Steam/Amazon/Visa) for access. The code is: `)}
                  className="px-2.5 py-1 bg-[#1a2133] hover:bg-[#252f47] text-purple-300 text-[11px] font-semibold rounded-full border border-purple-800/40 whitespace-nowrap transition cursor-pointer"
                >
                  🎁 Sent Gift Card
                </button>
                <button
                  type="button"
                  onClick={() => setInputText(`Hey ${partnerFirstName}! I sent USDT for VIP vault access. TXID: `)}
                  className="px-2.5 py-1 bg-[#1a2133] hover:bg-[#252f47] text-amber-300 text-[11px] font-semibold rounded-full border border-amber-800/40 whitespace-nowrap transition cursor-pointer"
                >
                  ⚡ Sent Crypto
                </button>
              </div>
            )}

            {/* Priority DM Tips Selector Bar */}
            {!isCreatorSelf && (
              <div className="flex-shrink-0 px-3 sm:px-4 py-1.5 bg-[#10141f] border-t border-[#1f2638] flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1 flex-shrink-0">
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    Priority DM:
                  </span>
                  {[
                    { label: "+$5 Quick Reply", val: "5" },
                    { label: "+$10 Priority Pin", val: "10" },
                    { label: "+$25 Video Request", val: "25" }
                  ].map(chip => (
                    <button
                      key={chip.val}
                      type="button"
                      onClick={() => setTipAmount(tipAmount === chip.val ? '' : chip.val)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        tipAmount === chip.val 
                          ? 'bg-amber-400 text-black border-amber-400 shadow-md shadow-amber-500/20' 
                          : 'bg-[#181f30] hover:bg-[#202940] text-amber-300 border-amber-700/40'
                      }`}
                    >
                      <span>{chip.label}</span>
                    </button>
                  ))}
                </div>
                {tipAmount && (
                  <button
                    type="button"
                    onClick={() => setTipAmount('')}
                    className="text-[10px] text-gray-400 hover:text-rose-400 font-semibold cursor-pointer flex-shrink-0"
                  >
                    Clear (${tipAmount})
                  </button>
                )}
              </div>
            )}

            {/* Tip In Chat Dropdown */}
            {showTipBox && (
              <div className="flex-shrink-0 p-2.5 sm:p-3 bg-[#111622] border-t border-[#1f2638] flex items-center gap-2 sm:gap-3 overflow-x-auto scrollbar-none">
                <span className="text-xs font-bold text-amber-400 flex items-center gap-1 flex-shrink-0">
                  <DollarSign className="w-3.5 h-3.5" /> Tip:
                </span>
                {['5', '10', '25', '50'].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTipAmount(val)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold border transition flex-shrink-0 ${
                      tipAmount === val ? 'bg-amber-400 text-black border-amber-400' : 'bg-[#1a2133] text-gray-300 border-[#2c364e]'
                    }`}
                  >
                    ${val}
                  </button>
                ))}
                <input
                  type="number"
                  placeholder="Custom $"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                  className="w-20 sm:w-24 bg-[#1a2133] border border-[#2c364e] rounded-xl px-2.5 py-1 text-xs text-white flex-shrink-0"
                />
              </div>
            )}

            {/* Input Bar */}
            <form onSubmit={handleSendMessage} className="flex-shrink-0 p-2.5 sm:p-4 border-t border-[#1f2638] bg-[#0e121b] flex items-center gap-2">
              <input
                type="text"
                placeholder={tipAmount ? `🔥 Send with $${tipAmount} tip...` : `Message ${activeThread.partner?.name || 'creator'}...`}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                className={`flex-1 min-w-0 bg-[#161c2b] border rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none ${
                  tipAmount ? 'border-amber-500/70 shadow-sm shadow-amber-500/20' : 'border-[#273148] focus:border-[#00aff0]'
                }`}
              />
              <button
                type="submit"
                disabled={sending || (!inputText.trim() && !tipAmount)}
                className={`px-4 sm:px-5 py-2.5 sm:py-3 disabled:opacity-40 font-extrabold text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-1.5 shadow-lg transition cursor-pointer flex-shrink-0 ${
                  tipAmount 
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-black shadow-amber-500/25' 
                    : 'bg-[#00aff0] hover:bg-[#0094cc] text-black shadow-cyan-500/20'
                }`}
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{tipAmount ? `Tip & Send` : `Send`}</span>
              </button>
            </form>

          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-[#131722]">
            <MessageSquare className="w-12 h-12 text-gray-600 mb-3" />
            <h4 className="text-base font-bold text-white mb-1">Select a Conversation</h4>
            <p className="text-xs text-gray-400 mb-4">Choose a creator from the left list or start a new chat with any creator on JustFans.</p>
            <button
              onClick={() => setShowNewChatModal(true)}
              className="px-4 py-2.5 bg-[#00aff0] hover:bg-[#0094cc] text-black font-extrabold text-xs rounded-xl shadow-lg flex items-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Message Any Creator</span>
            </button>
          </div>
        )}

      </div>

      {/* Multi-Creator Discovery & Direct Chat Modal */}
      {showNewChatModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#131722] border border-[#2b354e] rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
            <div className="p-4 border-b border-[#1f2638] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00aff0]" />
                <h3 className="font-extrabold text-sm text-white">Start Chat with Any Creator</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewChatModal(false)}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-[#1f2638] transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3 border-b border-[#1f2638] bg-[#0e121b]">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search creators by name, @handle or specialty..."
                  value={creatorSearch}
                  onChange={(e) => setCreatorSearch(e.target.value)}
                  className="w-full bg-[#161c2b] border border-[#273148] rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#00aff0]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {creatorsList
                .filter(c => {
                  if (!creatorSearch.trim()) return true;
                  const q = creatorSearch.toLowerCase();
                  return (
                    c.name?.toLowerCase().includes(q) ||
                    c.username?.toLowerCase().includes(q) ||
                    c.category?.toLowerCase().includes(q) ||
                    c.bio?.toLowerCase().includes(q)
                  );
                })
                .map((creator) => (
                  <div
                    key={creator.id}
                    className="p-3 bg-[#181e2b] hover:bg-[#1f283a] border border-[#273148] hover:border-[#00aff0]/40 rounded-2xl flex items-center justify-between gap-3 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={creator.avatar || (creator.id === 'creator-1' ? '/FhNtifmVQAEZDgwy.jpg' : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100')}
                        alt={creator.name}
                        className="w-11 h-11 rounded-xl object-cover border border-[#00aff0]/40 flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-white truncate">{creator.name}</p>
                          {creator.verified && <CheckCircle2 className="w-3 h-3 text-[#00aff0] flex-shrink-0" />}
                        </div>
                        <p className="text-[11px] text-gray-400 truncate">@{creator.username} · {creator.category || 'Creator'}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={startingChat}
                      onClick={() => handleStartChatWithCreator(creator.id)}
                      className="px-3.5 py-1.5 bg-[#00aff0] hover:bg-[#0094cc] text-black font-extrabold text-xs rounded-xl shadow transition cursor-pointer flex-shrink-0"
                    >
                      {startingChat ? 'Connecting...' : 'Chat / DM'}
                    </button>
                  </div>
                ))}
            </div>

            <div className="p-3 border-t border-[#1f2638] text-center bg-[#0e121b]">
              <p className="text-[10px] text-gray-500">
                You can chat directly with all trans models & creators on JustFans
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
