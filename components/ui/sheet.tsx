"use client"

import * as React from "react"
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog"
import { AnimatePresence, motion } from "framer-motion"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

interface SheetStateContextValue {
  isOpen: boolean
  onExitComplete?: () => void
}

const SheetStateContext = React.createContext<SheetStateContextValue>({
  isOpen: false,
})

const sheetBackdropVariants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.16, ease: [0.4, 0, 1, 1] as const },
  },
}

const sheetSlideOffsets = {
  top: { x: 0, y: -32 },
  right: { x: 36, y: 0 },
  bottom: { x: 0, y: 36 },
  left: { x: -36, y: 0 },
} as const

function Sheet({
  open,
  defaultOpen = false,
  onOpenChange,
  onExitComplete,
  ...props
}: SheetPrimitive.Root.Props & {
  onExitComplete?: () => void
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const isControlled = open !== undefined
  const isOpen = isControlled ? open : uncontrolledOpen

  const handleOpenChange: SheetPrimitive.Root.Props["onOpenChange"] = (
    nextOpen,
    details
  ) => {
    if (!isControlled) {
      setUncontrolledOpen(nextOpen)
    }
    onOpenChange?.(nextOpen, details)
  }

  const contextValue = React.useMemo(
    () => ({ isOpen, onExitComplete }),
    [isOpen, onExitComplete]
  )

  return (
    <SheetStateContext.Provider value={contextValue}>
      <SheetPrimitive.Root
        data-slot="sheet"
        open={isOpen}
        onOpenChange={handleOpenChange}
        {...props}
      />
    </SheetStateContext.Provider>
  )
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      hidden={false}
      render={
        <motion.div
          variants={sheetBackdropVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        />
      }
      className={cn(
        "fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] data-closed:pointer-events-none",
        className
      )}
      {...props}
    />
  )
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  overlayClassName,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
  overlayClassName?: string
}) {
  const { isOpen, onExitComplete } = React.useContext(SheetStateContext)
  const offset = sheetSlideOffsets[side]

  return (
    <SheetPortal keepMounted>
      <AnimatePresence onExitComplete={onExitComplete}>
        {isOpen && (
          <SheetOverlay key="sheet-overlay" className={overlayClassName} />
        )}
        {isOpen && (
          <SheetPrimitive.Popup
            key={`sheet-popup-${side}`}
            data-slot="sheet-content"
            data-side={side}
            hidden={false}
            render={
              <motion.div
                initial={{ opacity: 0, x: offset.x, y: offset.y }}
                animate={{
                  opacity: 1,
                  x: 0,
                  y: 0,
                  transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
                }}
                exit={{
                  opacity: 0,
                  x: offset.x,
                  y: offset.y,
                  transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
                }}
              />
            }
            className={cn(
              "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-xl outline-none will-change-[transform,opacity] data-closed:pointer-events-none data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
              className
            )}
            {...props}
          >
            {children}
            {showCloseButton && (
              <SheetPrimitive.Close
                data-slot="sheet-close"
                render={
                  <Button
                    variant="ghost"
                    className="absolute top-3 right-3 transition-colors"
                    size="icon-sm"
                  />
                }
              >
                <XIcon />
                <span className="sr-only">Close</span>
              </SheetPrimitive.Close>
            )}
          </SheetPrimitive.Popup>
        )}
      </AnimatePresence>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 p-4", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn(
        "font-heading text-base font-medium text-foreground",
        className
      )}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
