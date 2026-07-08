import AdvancedAIChat from '@/components/AdvancedAIChat';

export const metadata = {
  title: 'AI Shopping Assistant',
  description: 'Shop smarter with our AI-powered shopping assistant',
};

export default function AIChatPage() {
  return (
    <div className="w-full">
      <AdvancedAIChat />
    </div>
  );
}
