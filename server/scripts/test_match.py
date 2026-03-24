def is_name_match(registry_name, target_text):
    if not registry_name or not target_text:
        return False
        
    r_name = registry_name.lower().strip()
    t_text = target_text.lower().strip()
    
    if r_name == t_text:
        return True
        
    r_parts = r_name.split()
    
    import re
    # If target_text is very long, it's likely a full document text
    if len(t_text) > 200:
        pattern = r'\b' + re.escape(r_name) + r'\b'
        if re.search(pattern, t_text):
            return True
        
        if len(r_parts) == 2:
            reversed_name = f"{r_parts[1]} {r_parts[0]}"
            pattern_rev = r'\b' + re.escape(reversed_name) + r'\b'
            if re.search(pattern_rev, t_text):
                return True
        return False

    t_parts = t_text.split()
    
    if len(r_parts) == 2 and len(t_parts) == 2:
        if r_parts[0] == t_parts[1] and r_parts[1] == t_parts[0]:
            return True
            
    matched_words = 0
    for r_word in r_parts:
        if len(r_word) > 1:
            if r_word in t_parts:
                matched_words += 1
        else: # Single letter initial
            if any(t_word.startswith(r_word) for t_word in t_parts):
                matched_words += 1
                
    threshold = 0.8 * len(r_parts)
    if matched_words >= threshold or matched_words >= len(t_parts):
        return True
        
    return False

# Test cases
registry_name = "G SAI CHARAN"
cert_name = "CHADALAWADA SAI DHARUN KUMAR"
full_text = "This is a certificate for CHADALAWADA SAI DHARUN KUMAR. Issued on Jan 2026. G SAI CHARAN is the proctor."

print(f"Match '{registry_name}' with '{cert_name}':", is_name_match(registry_name, cert_name))
print(f"Match '{registry_name}' with full text (contains name as substring):", is_name_match(registry_name, "A" * 201 + "G SAI CHARANNATH")) # should be False due to \b
print(f"Match '{registry_name}' with full text (real match):", is_name_match(registry_name, "A" * 201 + full_text)) # should be True

registry_name_2 = "REPURI V V S S K MAHA LAKSHMI"
full_text_2 = "Certificate awarded to Bakka Sri Santosh Vihar. Authorized by: REPURI V V S S K MAHA LAKSHMI."
print(f"Match '{registry_name_2}' in text:", is_name_match(registry_name_2, "A" * 201 + full_text_2))
