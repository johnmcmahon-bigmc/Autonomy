import { useState } from 'react';
import { useCreateBuyerRoom } from './useBuyerRooms';
import { useHubSpotSearch } from './useHubSpotSearch';
import { useToast } from './use-toast';

interface BulkCreationProgress {
  total: number;
  completed: number;
  failed: number;
  current?: string;
}

export const useBulkBuyerRoomCreation = () => {
  const [progress, setProgress] = useState<BulkCreationProgress | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  
  const createBuyerRoom = useCreateBuyerRoom();
  const { getListContacts } = useHubSpotSearch();
  const { toast } = useToast();

  const createRoomsFromList = async (
    listId: string, 
    listName: string,
    templateId: string,
    templateData: any
  ) => {
    setIsCreating(true);
    
    try {
      // Get contacts from the HubSpot list
      const contacts = await getListContacts(listId);
      
      if (!contacts || contacts.length === 0) {
        toast({
          title: "No contacts found",
          description: "The selected list doesn't contain any contacts.",
          variant: "destructive"
        });
        return [];
      }

      // Group contacts by company
      const companiesMap = new Map();
      contacts.forEach((contact: any) => {
        const companyKey = contact.company || 'Unknown Company';
        if (!companiesMap.has(companyKey)) {
          companiesMap.set(companyKey, []);
        }
        companiesMap.get(companyKey).push(contact);
      });

      const companies = Array.from(companiesMap.entries());
      
      setProgress({
        total: companies.length,
        completed: 0,
        failed: 0
      });

      const createdRooms = [];
      let completed = 0;
      let failed = 0;

      // Create buyer rooms for each company
      for (const [companyName, companyContacts] of companies) {
        setProgress(prev => prev ? { ...prev, current: companyName } : null);
        
        try {
          const roomData = {
            room_name: `${companyName} - ${listName}`,
            buyer_company: companyName,
            buyer_contacts: companyContacts.map((c: any) => ({
              name: c.name,
              email: c.email,
              role: c.role || 'Contact'
            })),
            template_data: {
              template_id: templateId,
              ...templateData,
              source_list_id: listId,
              source_list_name: listName
            },
            mutual_action_plan: {
              items: [],
              progress: 0
            }
          };

          const room = await createBuyerRoom.mutateAsync(roomData);
          createdRooms.push(room);
          completed++;
          
        } catch (error) {
          console.error(`Failed to create room for ${companyName}:`, error);
          failed++;
        }

        setProgress(prev => prev ? { ...prev, completed, failed } : null);
        
        // Small delay to prevent overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      toast({
        title: "Bulk creation completed",
        description: `Created ${completed} rooms successfully. ${failed > 0 ? `${failed} failed.` : ''}`,
        variant: completed > 0 ? "default" : "destructive"
      });

      return createdRooms;
      
    } catch (error) {
      console.error('Bulk creation failed:', error);
      toast({
        title: "Bulk creation failed",
        description: "Failed to create buyer rooms from list.",
        variant: "destructive"
      });
      return [];
    } finally {
      setIsCreating(false);
      setProgress(null);
    }
  };

  return {
    progress,
    isCreating,
    createRoomsFromList
  };
};