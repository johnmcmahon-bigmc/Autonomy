import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { toast } from 'sonner';
import { useSlackTokenValidation } from './useSlackTokenValidation';

export function useSlackNotifications(productId?: string) {
  const { user } = useUser();
  const { hasValidToken } = useSlackTokenValidation(productId);

  const sendMissionAssignmentNotification = async (
    notificationProductId: string,
    slackUserId: string,
    missionElement: {
      title: string;
      element_type: string;
      due_date?: string;
      id: string;
    }
  ) => {
    if (!user?.id || !hasValidToken) {
      if (!hasValidToken) {
        toast.error('Slack integration needs to be reconnected');
      }
      return;
    }

    try {
      await ensureRLSContext(user.id);

        // Get Slack integration for this product
        const { data: integration } = await supabase
          .from('integrations')
          .select('id')
          .eq('product_id', notificationProductId)
          .eq('integration_type', 'slack')
          .single();

      if (!integration) {
        console.log('No Slack integration found for product');
        return;
      }

      // Format the message content
      const messageContent = {
        item_name: missionElement.title,
        item_type: missionElement.element_type.replace('_', ' '),
        due_date: missionElement.due_date ? new Date(missionElement.due_date).toLocaleDateString() : 'No due date set',
        deep_link: `https://vee.lovable.app/measure-your-mission?elementId=${missionElement.id}`,
        assigned_by: user.fullName || user.emailAddresses[0]?.emailAddress || 'Vee AI'
      };

      // Send DM via Slack messaging function
      const { data, error } = await supabase.functions.invoke('slack-messaging', {
        body: {
          operation: 'send_dm',
          integration_id: integration.id,
          user_id: slackUserId,
          message: messageContent,
          message_type: 'mission_assignment'
        }
      });

        if (error) {
          console.error('Failed to send Slack notification:', error);
          if (error.message?.includes('invalid_auth')) {
            toast.error('Slack integration needs to be reconnected');
          } else {
            toast.error('Failed to send Slack notification');
          }
          return;
        }

      console.log('Slack notification sent successfully:', data);
      toast.success('Owner assigned and Slack notification sent!');

    } catch (error) {
      console.error('Error sending Slack notification:', error);
      toast.error('Failed to send Slack notification');
    }
  };

  return {
    sendMissionAssignmentNotification
  };
}