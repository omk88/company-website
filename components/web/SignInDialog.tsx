import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import SignInForm from "./SignInForm";
import SignUpForm from "./SignUpForm";

interface SignInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignInSuccess?: () => void;
}

export function SignInDialog({ open, onOpenChange, onSignInSuccess }: SignInDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange} >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Sign In or Sign Up</DialogTitle>
                    <DialogDescription>
                        Sign in or sign up to continue your purchase.
                    </DialogDescription>
                </DialogHeader>
                <Tabs defaultValue="signin" className="w-full">
                    <TabsList className="w-full grid grid-cols-2">
                        <TabsTrigger 
                            value="signup" 
                            className="data-[state=inactive]:cursor-pointer data-[state=active]:cursor-default"
                        >
                            Sign up
                        </TabsTrigger>
                        <TabsTrigger 
                            value="signin" 
                            className="data-[state=inactive]:cursor-pointer data-[state=active]:cursor-default"
                        >
                            Sign in
                        </TabsTrigger>
                    </TabsList>
                    <div className="flex flex-col justify-start mt-4">
                        <TabsContent value="signup"><SignUpForm onSuccess={async () => { await fetch("/api/profile-callback", { cache: "no-store" }); onOpenChange(false); onSignInSuccess?.(); } } /></TabsContent>
                        <TabsContent value="signin"><SignInForm onSuccess={ () => { onOpenChange(false); onSignInSuccess?.(); } }/></TabsContent>
                    </div>
                </Tabs>
            </DialogContent>
        </Dialog>
    )
}