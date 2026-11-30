$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$source=[Drawing.Bitmap]::new('C:/Users/Mathe/Downloads/Projeto Maria Dolores Neiva/NeivaPoints/.neiva-gif-work/neiva-sprite.png')
New-Item -ItemType Directory -Force 'C:/Users/Mathe/Downloads/Projeto Maria Dolores Neiva/NeivaPoints/.neiva-gif-work/neiva-frames' | Out-Null
function Part($x,$y,$w,$h,$a,$b) {
 $dest=[Drawing.PointF[]]@([Drawing.PointF]::new($x,($y+$a)),[Drawing.PointF]::new(($x+$w),($y+$b)),[Drawing.PointF]::new($x,($y+$h+$a)))
 $g.DrawImage($source,$dest,[Drawing.RectangleF]::new($x,$y,$w,$h),[Drawing.GraphicsUnit]::Pixel)
}
for($i=0;$i -lt 100;$i++){
 $t=$i/20
 $u=[Math]::Min(1,[Math]::Min($t/0.80,(5-$t)/0.45))
 $u=$u*$u*(3-2*$u)
 $s=$u*[Math]::Sin(2*[Math]::PI*($t-0.65)/1.2)
 $dy=95-197*$u+9*$s
 $bmp=[Drawing.Bitmap]::new(495,650)
 $g=[Drawing.Graphics]::FromImage($bmp)
 $g.SmoothingMode='AntiAlias'
 $g.InterpolationMode='HighQualityBicubic'
 $g.TranslateTransform(13,15)
 $g.ScaleTransform(0.5,0.5)
 $state=$g.Save()
 $g.TranslateTransform(650,443+$dy)
 $g.RotateTransform((19*$s+20*(1-$u)))
 $g.FillRectangle([Drawing.Brushes]::SaddleBrown,-10,-110,20,160)
 $shape=[Drawing.Drawing2D.GraphicsPath]::new()
 $shape.AddPolygon([Drawing.Point[]]@([Drawing.Point]::new(0,-305),[Drawing.Point]::new(145,-60),[Drawing.Point]::new(-145,-60)))
 $yellow=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Point]::new(0,-305),[Drawing.Point]::new(0,-60),[Drawing.Color]::FromArgb(255,236,97),[Drawing.Color]::FromArgb(255,188,10))
 $edge=[Drawing.Pen]::new([Drawing.Color]::FromArgb(40,33,24),14)
 $edge.LineJoin='Round'
 $g.FillPath($yellow,$shape)
 $g.DrawPath($edge,$shape)
 $mark=[Drawing.Pen]::new([Drawing.Color]::Black,26)
 $mark.StartCap='Round'
 $mark.EndCap='Round'
 $g.DrawLine($mark,0,-212,0,-138)
 $g.FillEllipse([Drawing.Brushes]::Black,-14,-116,28,28)
 $g.Restore($state)
 Part 0 0 490 1254 0 0
 Part 490 0 205 280 0 0
 Part 490 280 160 390 0 $dy
 Part 650 280 45 390 $dy $dy
 Part 490 670 205 584 0 0
 $g.Dispose()
 $bmp.Save(('C:/Users/Mathe/Downloads/Projeto Maria Dolores Neiva/NeivaPoints/.neiva-gif-work/neiva-frames/{0:000}.gif' -f $i),[Drawing.Imaging.ImageFormat]::Gif)
 $bmp.Dispose()
 $shape.Dispose()
 $yellow.Dispose()
 $edge.Dispose()
 $mark.Dispose()
}
$source.Dispose()

