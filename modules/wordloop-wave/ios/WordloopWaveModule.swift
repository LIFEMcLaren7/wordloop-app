import ExpoModulesCore
import UIKit

public final class WordloopWaveModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WordloopWave")
    View(WaveView.self) {
      AsyncFunction("start") { (view: WaveView, colors: [UIColor], size: Double, duration: Double) in
        view.animate(colors, size: size, duration: duration)
      }
    }
  }
}

final class WaveView: ExpoView {
  func animate(_ colors: [UIColor], size: CGFloat, duration: Double) {
    guard size > 0, duration > 0, !bounds.isEmpty else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    defer { CATransaction.commit() }
    layer.sublayers?.forEach { $0.removeFromSuperlayer() }
    let columns = Int((bounds.width / size).rounded())
    let rows = Int(ceil(bounds.height / size))
    let now = layer.convertTime(CACurrentMediaTime(), from: nil)
    let angles = [0.0, 3, 12, 26, 45, 66, 82, 90, 85, 89, 90]
    let scales = [0.001, 0.42, 0.80, 0.85, 0.82, 0.86, 0.95, 1.02, 0.94, 0.54, 0.001]
    let lift = [0.0, 0, 1, 2, 3, 2, 1, -1, 1, 0, 0]
    for (d, color) in colors.enumerated() {
      let first = max(0, d - rows + 1)
      let last = min(d, columns - 1)
      guard last >= first else { continue }
      // Replicate one rotating cube along the entire anti-diagonal.
      let band = CAReplicatorLayer()
      band.frame = bounds
      band.instanceCount = last - first + 1
      band.instanceTransform = CATransform3DMakeTranslation(size, -size, 0)
      band.preservesDepth = true
      layer.addSublayer(band)
      let cube = CATransformLayer()
      cube.frame = CGRect(x: CGFloat(first)*size, y: CGFloat(d-first)*size, width: size, height: size)
      band.addSublayer(cube)
      for side in 0...1 {
        let face = CALayer()
        face.frame = cube.bounds
        face.backgroundColor = color.cgColor
        face.borderWidth = 1
        face.borderColor = UIColor.black.cgColor
        face.isDoubleSided = false
        if side == 1 {
          let shade = CALayer()
          shade.frame = face.bounds
          shade.backgroundColor = UIColor.black.withAlphaComponent(0.24).cgColor
          face.addSublayer(shade)
        }
        let rotation = CATransform3DMakeRotation(CGFloat(side) * .pi / 2, 0, 1, 0)
        face.transform = CATransform3DTranslate(rotation, 0, 0, size * 0.46)
        cube.addSublayer(face)
      }
      let spin = CAKeyframeAnimation(keyPath: "transform")
      spin.values = angles.indices.map { i -> NSValue in
        let scale = scales[i] * 0.92
        var t = CATransform3DIdentity
        t.m34 = -1 / (size * 7)
        t = CATransform3DTranslate(t, 0, -lift[i], 0)
        t = CATransform3DScale(t, scale, scale, scale)
        t = CATransform3DRotate(t, -0.16 * sin(Double(i) * .pi / 10), 1, 0, 0)
        return NSValue(caTransform3D: CATransform3DRotate(t, -angles[i] * .pi / 180, 0, 1, 0))
      }
      cube.transform = CATransform3DMakeScale(0, 0, 0)
      spin.beginTime = now + duration * 0.72 * CGFloat(d+1) * size / (bounds.width + bounds.height)
      spin.duration = duration * 0.28
      cube.add(spin, forKey: "flip")
    }
  }
}
