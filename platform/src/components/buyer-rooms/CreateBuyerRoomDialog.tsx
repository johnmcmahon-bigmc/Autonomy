import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, X, Building2, Mail, Search, List, Briefcase, Users } from "@/components/icons/ds";
import { UserPlus, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useCreateBuyerRoom } from "@/hooks/useBuyerRooms";
import { useBuyerRoomTemplates } from "@/hooks/useBuyerRoomTemplates";
import { useHubSpotSearch, HubSpotSearchResult } from "@/hooks/useHubSpotSearch";
import { useBulkBuyerRoomCreation } from "@/hooks/useBulkBuyerRoomCreation";

const formSchema = z.object({
  room_name: z.string().min(1, "Room name is required"),
  buyer_company: z.string().optional(),
  template_id: z.string().min(1, "Please select a template"),
  deal_id: z.string().optional(),
  buyer_contacts: z.array(
    z.object({
      name: z.string().min(1, "Name is required"),
      email: z.string().email("Valid email is required"),
      role: z.string().min(1, "Role is required"),
    })
  ).min(1, "At least one buyer contact is required"),
  hubspot_source: z.object({
    id: z.string(),
    name: z.string(),
    type: z.enum(['deal', 'list', 'company', 'manual'])
  }).optional(),
});

type FormData = z.infer<typeof formSchema>;

interface CreateBuyerRoomDialogProps {
  children: React.ReactNode;
  hubspotDeal?: {
    id: string;
    name: string;
    company?: string;
    contacts?: Array<{
      name: string;
      email: string;
      role?: string;
    }>;
  };
}

export function CreateBuyerRoomDialog({ children, hubspotDeal }: CreateBuyerRoomDialogProps) {
  const [open, setOpen] = useState(false);
  const [newContact, setNewContact] = useState({ name: "", email: "", role: "" });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSource, setSelectedSource] = useState<HubSpotSearchResult | null>(null);
  const [activeTab, setActiveTab] = useState<'deals' | 'lists' | 'companies'>('deals');
  
  const createBuyerRoom = useCreateBuyerRoom();
  const { data: templates, isLoading: templatesLoading } = useBuyerRoomTemplates();
  const { isLoading: isSearching, results, searchHubSpot, clearResults } = useHubSpotSearch();
  const { progress, isCreating, createRoomsFromList } = useBulkBuyerRoomCreation();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      room_name: hubspotDeal?.name || "",
      buyer_company: hubspotDeal?.company || "",
      template_id: "",
      deal_id: hubspotDeal?.id || "",
      buyer_contacts: hubspotDeal?.contacts?.map(c => ({
        name: c.name,
        email: c.email,
        role: c.role || "Contact"
      })) || [{ name: "", email: "", role: "" }],
      hubspot_source: hubspotDeal ? {
        id: hubspotDeal.id,
        name: hubspotDeal.name,
        type: 'deal' as const
      } : undefined,
    },
  });

  // Search functionality
  useEffect(() => {
    const delayedSearch = setTimeout(() => {
      if (searchQuery.length >= 2) {
        searchHubSpot(searchQuery, activeTab);
      } else {
        clearResults();
      }
    }, 300);

    return () => clearTimeout(delayedSearch);
  }, [searchQuery, activeTab]);

  const watchedContacts = form.watch("buyer_contacts");

  const onSubmit = async (data: FormData) => {
    try {
      const selectedTemplate = templates?.find(t => t.id === data.template_id);
      
      // Handle bulk creation for lists
      if (selectedSource?.type === 'list') {
        await createRoomsFromList(
          selectedSource.id,
          selectedSource.name,
          data.template_id,
          {
            template_type: selectedTemplate?.template_type,
            template_name: selectedTemplate?.name,
          }
        );
      } else {
        // Single room creation
        await createBuyerRoom.mutateAsync({
          room_name: data.room_name,
          buyer_company: data.buyer_company,
          buyer_contacts: data.buyer_contacts,
          deal_id: data.deal_id,
          template_data: {
            template_id: data.template_id,
            template_type: selectedTemplate?.template_type,
            template_name: selectedTemplate?.name,
            hubspot_source: data.hubspot_source
          },
          mutual_action_plan: {
            items: [],
            progress: 0
          }
        });
      }
      
      setOpen(false);
      form.reset();
      setSelectedSource(null);
      setSearchQuery("");
      clearResults();
    } catch (error) {
      console.error("Failed to create buyer room:", error);
    }
  };

  const handleSourceSelect = (source: HubSpotSearchResult) => {
    setSelectedSource(source);
    
    if (source.type === 'deal') {
      form.setValue('room_name', source.name);
      form.setValue('deal_id', source.id);
    } else if (source.type === 'company') {
      form.setValue('buyer_company', source.name);
      form.setValue('room_name', `${source.name} - Buyer Room`);
    } else if (source.type === 'list') {
      form.setValue('room_name', `${source.name} - Bulk Rooms`);
    }
    
    form.setValue('hubspot_source', {
      id: source.id,
      name: source.name,
      type: source.type
    });
    
    clearResults();
    setSearchQuery("");
  };

  const addContact = () => {
    if (newContact.name && newContact.email && newContact.role) {
      const currentContacts = form.getValues("buyer_contacts");
      form.setValue("buyer_contacts", [...currentContacts, newContact]);
      setNewContact({ name: "", email: "", role: "" });
    }
  };

  const removeContact = (index: number) => {
    const currentContacts = form.getValues("buyer_contacts");
    form.setValue("buyer_contacts", currentContacts.filter((_, i) => i !== index));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Buyer Room</DialogTitle>
          <DialogDescription>
            Set up buyer enablement rooms from HubSpot deals, lists, or companies with personalized content and mutual action plans.
          </DialogDescription>
        </DialogHeader>

        {progress && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Creating buyer rooms...</span>
              <span>{progress.completed} / {progress.total}</span>
            </div>
            <Progress value={(progress.completed / progress.total) * 100} />
            {progress.current && (
              <p className="text-sm text-muted-foreground">
                Current: {progress.current}
              </p>
            )}
          </div>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* HubSpot Source Selection */}
            {!selectedSource && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Select HubSpot Source</h3>
                
                <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="deals" className="flex items-center gap-2">
                      <Briefcase className="h-4 w-4" />
                      Deals
                    </TabsTrigger>
                    <TabsTrigger value="lists" className="flex items-center gap-2">
                      <List className="h-4 w-4" />
                      Lists
                    </TabsTrigger>
                    <TabsTrigger value="companies" className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Companies
                    </TabsTrigger>
                  </TabsList>
                  
                  <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={`Search HubSpot ${activeTab}...`}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                    {isSearching && (
                      <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin" />
                    )}
                  </div>

                  {results.length > 0 && (
                    <div className="max-h-48 overflow-y-auto border rounded-ds-8">
                      {results.map((result) => (
                        <div
                          key={result.id}
                          className="p-3 hover:bg-accent cursor-pointer border-b last:border-b-0"
                          onClick={() => handleSourceSelect(result)}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="font-medium">{result.name}</h4>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                {result.type === 'deal' && (
                                  <>
                                    {result.amount && <span>${result.amount.toLocaleString()}</span>}
                                    {result.stage && <span>• {result.stage}</span>}
                                  </>
                                )}
                                {result.type === 'list' && (
                                  <span>{result.size} contacts</span>
                                )}
                                {result.type === 'company' && (
                                  <>
                                    {result.industry && <span>{result.industry}</span>}
                                    {result.employees && <span>• {result.employees} employees</span>}
                                  </>
                                )}
                              </div>
                            </div>
                            <Badge variant="outline">{result.type}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Tabs>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setSelectedSource({ id: 'manual', name: 'Manual Entry', type: 'deal' } as any)}
                  className="w-full"
                >
                  Or create manually without HubSpot data
                </Button>
              </div>
            )}

            {selectedSource && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-medium">Selected Source</h3>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Badge variant="outline">{selectedSource.type}</Badge>
                      <span>{selectedSource.name}</span>
                      {selectedSource.type === 'list' && (
                        <span className="text-[#594CE8]">• Will create multiple rooms</span>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedSource(null);
                      form.setValue('hubspot_source', undefined);
                    }}
                  >
                    <X className="h-4 w-4" />
                    Change
                  </Button>
                </div>
              </div>
            )}

            {/* Basic Information */}
            {selectedSource && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Room Configuration</h3>
                
                <FormField
                  control={form.control}
                  name="room_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Room Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Acme Corp Enterprise Deal" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="buyer_company"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Buyer Company</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Building2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input placeholder="e.g., Acme Corporation" className="pl-10" {...field} />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="deal_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Deal ID (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="HubSpot Deal ID" {...field} />
                      </FormControl>
                      <FormDescription>
                        Link this room to a specific HubSpot deal
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {/* Template Selection */}
            {selectedSource && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Room Template</h3>
                
                <FormField
                  control={form.control}
                  name="template_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Template</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a room template" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {templatesLoading ? (
                            <SelectItem value="loading" disabled>Loading templates...</SelectItem>
                          ) : (
                            templates?.map((template) => (
                              <SelectItem key={template.id} value={template.id}>
                                <div className="flex flex-col items-start">
                                  <span>{template.name}</span>
                                  <span className="text-xs text-muted-foreground">
                                    {template.description}
                                  </span>
                                </div>
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Choose a template that matches your sales process
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {/* Buyer Contacts */}
            {selectedSource && selectedSource.type !== 'list' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Buyer Contacts</h3>
                
                {/* Existing Contacts */}
                <div className="space-y-2">
                  {watchedContacts.map((contact, index) => (
                    <div key={index} className="flex items-center gap-2 p-3 border rounded-ds-8">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <div className="flex-1">
                        <div className="font-medium">{contact.name}</div>
                        <div className="text-sm text-muted-foreground">{contact.email}</div>
                      </div>
                      <Badge variant="outline">{contact.role}</Badge>
                      {watchedContacts.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeContact(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add New Contact */}
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    placeholder="Full Name"
                    value={newContact.name}
                    onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                  />
                  <Input
                    placeholder="Email"
                    type="email"
                    value={newContact.email}
                    onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                  />
                  <div className="flex gap-1">
                    <Input
                      placeholder="Role"
                      value={newContact.role}
                      onChange={(e) => setNewContact({ ...newContact, role: e.target.value })}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addContact}
                      disabled={!newContact.name || !newContact.email || !newContact.role}
                    >
                      <UserPlus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            {selectedSource && (
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createBuyerRoom.isPending || isCreating}>
                  {isCreating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {selectedSource.type === 'list' ? 'Creating Rooms...' : 'Creating...'}
                    </>
                  ) : (
                    selectedSource.type === 'list' ? 'Create Rooms from List' : 'Create Room'
                  )}
                </Button>
              </div>
            )}
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
