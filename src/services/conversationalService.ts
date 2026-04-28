import { Worker } from '../types';

export type Intent = 'GREETING' | 'SERVICE_REQUEST' | 'CLARIFICATION' | 'CASUAL' | 'REFERRAL' | 'UNKNOWN';

export interface ConversationState {
  intent: Intent;
  serviceType?: string;
  urgency?: 'urgent' | 'normal';
  problemDescription?: string;
  isComplete: boolean;
}

const SERVICE_KEYWORDS = {
  plumber: ['plumber', 'pipe', 'leak', 'drain', 'toilet', 'faucet', 'sink', 'water', 'flooding', 'clogged', 'plumbing'],
  electrician: ['electrician', 'light', 'socket', 'wiring', 'power', 'fuse', 'electricity', 'blackout', 'short circuit', 'tv', 'fridge', 'refrigerator', 'ac', 'air condition', 'fan', 'microwave', 'oven', 'blown'],
  carpenter: ['carpenter', 'wood', 'furniture', 'door', 'cabinet', 'shelf', 'repair door', 'table', 'chair', 'broken chair', 'broken table', 'hinge', 'deck', 'wooden'],
  cleaner: ['cleaner', 'cleaning', 'housekeeping', 'laundry', 'scrub', 'dusting', 'messy', 'dirty', 'stain', 'vacuum'],
  painter: ['painter', 'paint', 'wall', 'coating', 'decoration', 'refurbish', 'scraped'],
  mechanic: ['mechanic', 'car', 'engine', 'brake', 'repair car', 'vehicle', 'tire', 'battery', 'oil change', 'not starting'],
  welder: ['welder', 'gate', 'iron', 'steel', 'metal', 'welding', 'railings', 'fence'],
  mason: ['mason', 'brick', 'wall', 'cement', 'foundation', 'concrete', 'tile', 'pavement']
};

const DIY_TIPS: Record<string, string[]> = {
  plumber: [
    "If it's a minor pipe leak, try tightening the joint with a wrench first.",
    "For a clogged sink, a mixture of baking soda and vinegar can often do the trick!",
    "If water is overflowing, locate the main shut-off valve immediately to prevent damage."
  ],
  electrician: [
    "Check your circuit breaker first; it might just be a tripped switch.",
    "If a single outlet isn't working, check if it's a GFCI outlet and try pressing the 'Reset' button.",
    "Remember: Never work on exposed wires while the power is on."
  ],
  appliance: [
    "If your fridge isn't cooling, check if the coils at the back are dusty – a quick vacuum can help.",
    "For a noisy washing machine, ensure it's sitting perfectly level on the floor."
  ],
  cleaner: [
    "White vinegar and water is an excellent, eco-friendly way to clean glass and mirrors streak-free."
  ]
};

const FOLLOW_UPS: Record<string, string[]> = {
  plumber: [
    "Could you tell me more about the leak? Is it a dripping faucet or a burst pipe?",
    "Do you need this fixed immediately, or can it wait until tomorrow?"
  ],
  electrician: [
    "Is the power out in the whole house or just one room?",
    "Are there any burning smells or sparks coming from the wires?"
  ],
  general: [
    "Can you provide a bit more detail about the issue?",
    "How soon do you need someone to look at this?"
  ]
};

export class ConversationalService {
  private static greetings = ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'yo', 'sup'];
  
  static detectIntent(input: string): Intent {
    const text = input.toLowerCase().trim();
    
    if (this.greetings.some(g => text === g || text.startsWith(g + ' '))) {
      return 'GREETING';
    }
    
    // Improved detection: check if there's enough context for a service request
    const serviceType = this.extractServiceType(text);
    if (serviceType) return 'SERVICE_REQUEST';

    // Broaden service request detection to include "need", "fix", "broke", etc. 
    // or specific item mentions even without direct keyword match yet
    const workActions = ['fix', 'repair', 'broke', 'broken', 'need', 'help with', 'looking for', 'someone to', 'not working', 'stopped working'];
    const hasAction = workActions.some(action => text.toLowerCase().includes(action));
    const serviceKeywords = Object.values(SERVICE_KEYWORDS).flat();
    const hasItem = serviceKeywords.some(k => {
      const escapedK = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escapedK}\\b`, 'i');
      return regex.test(text);
    });

    // Avoid matching general food/snack/store queries as service requests
    const generalShopping = ['snack', 'food', 'grocery', 'buy', 'shop', 'store', 'mall', 'eat'];
    const isShopping = generalShopping.some(k => text.toLowerCase().includes(k));

    if (!isShopping && (hasAction || hasItem) && text.split(' ').length >= 2) {
      return 'SERVICE_REQUEST';
    }
    
    if (text.length < 15 && (text.includes('yes') || text.includes('no') || text.includes('ok') || text.includes('sure'))) {
      return 'CLARIFICATION';
    }
    
    if (text.includes('refer') || text.includes('invite') || text.includes('join')) {
      return 'REFERRAL';
    }

    return 'CASUAL';
  }

  static extractServiceType(input: string): string | undefined {
    const text = input.toLowerCase();
    for (const [type, keywords] of Object.entries(SERVICE_KEYWORDS)) {
      if (keywords.some(k => {
        const escapedK = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`\\b${escapedK}\\b`, 'i');
        return regex.test(text);
      })) return type;
    }
    return undefined;
  }

  static isUrgent(input: string): boolean {
    const text = input.toLowerCase();
    const urgentWords = ['urgent', 'emergency', 'now', 'asap', 'immediately', 'leaking', 'flooding', 'smoke', 'fire', 'burst'];
    return urgentWords.some(w => text.includes(w));
  }

  static getRandomTip(serviceType?: string): string | undefined {
    if (!serviceType || !DIY_TIPS[serviceType]) return undefined;
    const tips = DIY_TIPS[serviceType];
    return tips[Math.floor(Math.random() * tips.length)];
  }

  static getResponse(
    intent: Intent, 
    state: ConversationState, 
    workers: Worker[] = [], 
    userName?: string
  ): { text: string; workers?: Worker[]; suggestion?: string } {
    const timeOfDay = new Date().getHours();
    const greeting = timeOfDay < 12 ? "Good morning" : timeOfDay < 17 ? "Good afternoon" : "Good evening";
    
    switch (intent) {
      case 'GREETING':
        return { 
          text: `${greeting}${userName ? ', ' + userName : ''}! I'm Korlyn Assistant. How can I help you find the right pro today?` 
        };
        
      case 'SERVICE_REQUEST':
        if (workers.length > 0) {
          const type = state.serviceType || 'pro';
          const tip = this.getRandomTip(state.serviceType);
          const questioning = state.serviceType ? `It sounds like you might need **${state.serviceType}** services. ` : '';
          return {
            text: `${questioning}I found ${workers.length} skilled ${type}s near you. Based on your request, these are the best matches:`,
            workers,
            suggestion: tip ? `💡 **Pro Tip:** ${tip}` : undefined
          };
        } else {
          const referralNudge = "\n\n**Know a great pro?** If you can't find who you need here, invite a local specialist to join Korlyn so others can find them easily!";
          return {
            text: `I couldn't find any ${state.serviceType || 'suitable pros'} in your immediate area right now. Would you like me to expand the search, or check back later?` + referralNudge
          };
        }
        
      case 'CLARIFICATION':
        return {
          text: "Thanks for clarifying! Let me look into that for you..."
        };

      case 'REFERRAL':
        return {
          text: "That's awesome! Growing our local community helps everyone find quality service faster. You can share your personal invite link from your profile settings."
        };
        
      case 'CASUAL':
      default:
        return {
          text: "I'm here to help you find local experts for your home or business. Just tell me what you need, like 'I need a plumber for a leak'."
        };
    }
  }

  static getFollowUp(serviceType?: string): string {
    const questions = serviceType && FOLLOW_UPS[serviceType] ? FOLLOW_UPS[serviceType] : FOLLOW_UPS.general;
    return questions[Math.floor(Math.random() * questions.length)];
  }
}
