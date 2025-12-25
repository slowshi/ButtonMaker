'use client'

import { useRef, useState } from 'react'
import Cropper, { ReactCropperElement } from 'react-cropper'
import 'cropperjs/dist/cropper.css'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

// Letter paper dimensions at 300 DPI
const DPI = 300
const PAGE_WIDTH = 8.5 * DPI  // 2550px
const PAGE_HEIGHT = 11 * DPI  // 3300px
const CIRCLE_SIZE = 3.375 * DPI // 3 3/8" circle for buttons

export default function Home() {
  const [images, setImages] = useState<(string | null)[]>([null, null, null, null])
  const [printLayout, setPrintLayout] = useState<string | null>(null)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([null, null, null, null])
  
  // Cropping state
  const [cropDialogOpen, setCropDialogOpen] = useState(false)
  const [currentCropIndex, setCurrentCropIndex] = useState<number | null>(null)
  const [cropImage, setCropImage] = useState<string>('')
  const cropperRef = useRef<ReactCropperElement>(null)

  const handleFileSelect = (index: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      const result = e.target?.result as string
      setCropImage(result)
      setCurrentCropIndex(index)
      setCropDialogOpen(true)
    }
    reader.readAsDataURL(file)
  }

  const handleCropComplete = () => {
    const cropper = cropperRef.current?.cropper
    if (!cropper || currentCropIndex === null) return

    const croppedCanvas = cropper.getCroppedCanvas({
      maxWidth: 1024,
      maxHeight: 1024,
    })

    if (!croppedCanvas) return

    // Create circular crop
    const size = Math.min(croppedCanvas.width, croppedCanvas.height)
    const circleCanvas = document.createElement('canvas')
    circleCanvas.width = size
    circleCanvas.height = size
    const ctx = circleCanvas.getContext('2d')
    if (!ctx) return

    // Draw circular clip
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
    ctx.closePath()
    ctx.clip()

    // Center the cropped image in the circle
    const offsetX = (croppedCanvas.width - size) / 2
    const offsetY = (croppedCanvas.height - size) / 2
    ctx.drawImage(croppedCanvas, -offsetX, -offsetY, croppedCanvas.width, croppedCanvas.height)

    const circularImageUrl = circleCanvas.toDataURL('image/png')

    setImages(prev => {
      const newImages = [...prev]
      newImages[currentCropIndex] = circularImageUrl
      return newImages
    })

    setCropDialogOpen(false)
    setCropImage('')
    setCurrentCropIndex(null)
    setPrintLayout(null)
  }

  const handleRemoveImage = (index: number) => {
    setImages(prev => {
      const newImages = [...prev]
      newImages[index] = null
      return newImages
    })
    if (inputRefs.current[index]) {
      inputRefs.current[index]!.value = ''
    }
    setPrintLayout(null)
  }

  const handleGeneratePrintLayout = async () => {
    const validImages = images.filter(Boolean) as string[]
    if (validImages.length === 0) return

    const canvas = document.createElement('canvas')
    canvas.width = PAGE_WIDTH
    canvas.height = PAGE_HEIGHT
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // White background
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT)

    // Calculate grid layout (2x2) for circular buttons
    const cols = 2
    const rows = 2
    const spacing = 0.375 * DPI // 3/8" spacing between circles

    const totalWidth = cols * CIRCLE_SIZE + (cols - 1) * spacing
    const totalHeight = rows * CIRCLE_SIZE + (rows - 1) * spacing
    const startX = (PAGE_WIDTH - totalWidth) / 2
    const startY = (PAGE_HEIGHT - totalHeight) / 2

    // Load and draw each image as a circle
    for (let i = 0; i < 4; i++) {
      const imageData = images[i]
      if (!imageData) continue

      const row = Math.floor(i / cols)
      const col = i % cols

      const x = startX + col * (CIRCLE_SIZE + spacing)
      const y = startY + row * (CIRCLE_SIZE + spacing)

      const img = new Image()
      await new Promise<void>((resolve) => {
        img.onload = () => resolve()
        img.onerror = () => resolve()
        img.src = imageData
      })

      // Draw circular clipped image
      ctx.save()
      ctx.beginPath()
      ctx.arc(x + CIRCLE_SIZE / 2, y + CIRCLE_SIZE / 2, CIRCLE_SIZE / 2, 0, Math.PI * 2)
      ctx.closePath()
      ctx.clip()
      ctx.drawImage(img, x, y, CIRCLE_SIZE, CIRCLE_SIZE)
      ctx.restore()
    }

    const layoutUrl = canvas.toDataURL('image/jpeg', 0.92)
    setPrintLayout(layoutUrl)
  }

  const handlePrint = () => {
    if (!printLayout) return

    const printWindow = window.open('', '_blank')
    if (!printWindow) return

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Print Layout</title>
          <style>
            @page {
              size: letter;
              margin: 0;
            }
            body {
              margin: 0;
              padding: 0;
              display: flex;
              justify-content: center;
              align-items: center;
            }
            img {
              width: 8.5in;
              height: 11in;
              display: block;
            }
          </style>
        </head>
        <body>
          <img src="${printLayout}" alt="Print Layout" />
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
    }, 250)
  }

  const handleDownload = () => {
    if (!printLayout) return
    const link = document.createElement('a')
    link.download = 'button-print-layout.jpg'
    link.href = printLayout
    link.click()
  }

  const uploadedCount = images.filter(Boolean).length

  return (
    <div className="min-h-screen bg-background p-6 md:p-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Button Maker</h1>
          <p className="text-muted-foreground">
            Upload 4 images to create circular buttons on US Letter paper
          </p>
        </header>

        {/* Image Upload Grid */}
        <Card>
          <CardHeader>
            <CardTitle>Upload Images ({uploadedCount}/4)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              {images.map((image, index) => (
                <div
                  key={index}
                  className="relative aspect-square border-2 border-dashed border-border rounded-full overflow-hidden bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  {image ? (
                    <>
                      <img
                        src={image}
                        alt={`Upload ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() => handleRemoveImage(index)}
                        className="absolute top-2 right-2 bg-destructive text-white rounded-full w-7 h-7 flex items-center justify-center text-sm font-bold hover:bg-destructive/80 transition-colors"
                      >
                        ×
                      </button>
                    </>
                  ) : (
                    <label className="flex flex-col items-center justify-center w-full h-full cursor-pointer">
                      <div className="text-4xl text-muted-foreground/50 mb-2">+</div>
                      <span className="text-sm text-muted-foreground">Image {index + 1}</span>
                      <Input
                        ref={(el) => { inputRefs.current[index] = el }}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileSelect(index, e)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Generate Button */}
        <Button
          onClick={handleGeneratePrintLayout}
          disabled={uploadedCount === 0}
          className="w-full h-12 text-base"
          size="lg"
        >
          Generate Print Layout
        </Button>

        {/* Print Layout Preview */}
        {printLayout && (
          <Card>
            <CardHeader>
              <CardTitle>Print Layout Preview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                US Letter (8.5&quot; × 11&quot;) at 300 DPI • 3 3/8&quot; circular buttons • 2×2 grid
              </p>
              <div className="flex justify-center">
                <img
                  src={printLayout}
                  alt="Print Layout"
                  className="max-w-full h-auto border shadow-lg rounded"
                  style={{ maxHeight: '600px' }}
                />
              </div>
              <div className="flex gap-3">
                <Button onClick={handlePrint} className="flex-1">
                  Print
                </Button>
                <Button onClick={handleDownload} variant="secondary" className="flex-1">
                  Download
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Crop Dialog */}
      <Dialog open={cropDialogOpen} onOpenChange={setCropDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Crop Image</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Position the crop area over your image. It will be cropped to a circle.
            </p>
            <div className="max-h-[60vh] overflow-hidden">
              {cropImage && (
                <Cropper
                  ref={cropperRef}
                  src={cropImage}
                  style={{ height: '100%', width: '100%', maxHeight: '50vh' }}
                  aspectRatio={1}
                  viewMode={1}
                  guides={true}
                  background={false}
                  responsive={true}
                  autoCropArea={1}
                  checkOrientation={false}
                />
              )}
            </div>
            <div className="flex gap-3">
              <Button onClick={handleCropComplete} className="flex-1">
                Done
              </Button>
              <Button 
                onClick={() => {
                  setCropDialogOpen(false)
                  setCropImage('')
                  setCurrentCropIndex(null)
                }} 
                variant="secondary" 
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
